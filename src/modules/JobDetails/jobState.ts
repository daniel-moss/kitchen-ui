import { useEffect, useRef, useState } from "react";

import { BadgeJobStatusStatus } from "../../components/Badge/BadgeJobStatus";
import { COMPANY } from "../../data/db";
import { LIFECYCLE_META, LIFECYCLE_ORDER, LifecyclePeriod, LifecycleRow } from "./JobLifecycleModule/lifecycleData";
import { isInternalOnHold } from "./PauseJobForm";
import { isPastDue, Scheduling } from "./SchedulingForm";

export type { LifecyclePeriod, LifecycleRow } from "./JobLifecycleModule/lifecycleData";

// The job's lifecycle state for the prototype. `pastDue` is not stored — it is
// derived from an `upcoming` job whose scheduled time has passed.
// `completed` = the work is done and the summary sent; `finalized` = it has
// been marked as invoiced or estimated (Figma 24567-138760 / 24568-141430).
export type JobStatus =
  // A job SAVED AS A DRAFT from the "New job" form — not created yet. Read-only
  // on this page: the only ways out are "Resume draft" (the form) and "Delete
  // draft" (Figma 30866-57849, 2026-12-03).
  | "draft"
  | "upcoming"
  | "active"
  | "cancelled"
  | "unscheduled"
  | "quickPaused"
  | "onHold"
  | "completed"
  | "finalized";

export interface JobState {
  status: JobStatus;
  /** The selected sub-status for active / quick-paused / on-hold (its copy
   *  becomes the badge + the menu-header caption). */
  subStatus?: string;
  /** Active = the Start reason; Cancelled/paused = the corresponding reason. */
  statusMessage?: string;
  /**
   * What the Status module calls `statusMessage` — the reason it came from:
   * "Start reason", "Cancellation reason", "Reschedule reason"… Every action that
   * writes the message writes this too. Unset → "Status message".
   */
  statusMessageLabel?: string;
  /** Has the job ever been started? Drives "Started on" in the cancelled module. */
  everStarted: boolean;
  /**
   * When the job was SCHEDULED — the moment somebody booked the visit, not the
   * visit itself ("Scheduled for" is the visit, and the two are different
   * dates on purpose — Daniel, 2026-10-06). Seeded from the job's own history.
   */
  scheduledAt?: string;
  /** When the job was FIRST started ("Started on") — set once, never changes. */
  startedAt?: string;
  /** When the job was LAST made active ("Active on") — updates on every start/resume. */
  activeAt?: string;
  /** When the job was quick-paused / put on hold ("Paused on" / "On hold on"). */
  pausedAt?: string;
  /** When the job was cancelled (Cancelled on). */
  cancelledAt?: string;
  /** When the job was unscheduled (Unscheduled on). */
  unscheduledAt?: string;
  /** When the Complete flow was submitted ("Completed on"). */
  completedAt?: string;
  /** When the job was marked as invoiced / estimated ("Finalized on"). */
  finalizedAt?: string;
}

export const defaultJob: JobState = { status: "upcoming", everStarted: false };

// ---- the job lifecycle (Figma "Job lifecycle" module 24560-134494) ----------
// Every status the job has ENTERED, with the stretches it spent in each. The
// module lists a status only when it has stretches, so a fresh job shows one
// row and the list grows as the job is driven (Daniel: honest live-only).
//
// The SHAPE and the per-status look live with the concepts, in
// ./JobLifecycleModule/lifecycleData.ts — five modules render this data and
// they must all read it the same way.

/**
 * The statuses that can carry a sub-status ("Working", "Lunch", "Parts
 * needed"). Figma "Statuses" 24575-150808: when the company HAS sub-statuses
 * for one of these, the row is named by the sub-status; without one it keeps
 * the general status name.
 *
 * It names the status EVERYWHERE the status is shown — the lifecycle row, the
 * Status module's badge, and the jobs list — so this is the one list.
 */
export const SUBSTATUS_ROWS = ["active", "quickPaused", "onHold", "completed"];

/**
 * Tracks how long the job spends in each status, live.
 *
 * `billableSec` is what the module's "Billable time" highlight shows: the time
 * in every sub-status whose "Billable time" switch is on (Daniel, 2026-12-21;
 * production `billable_time`). A row without a sub-status, or whose sub-status
 * is no longer in the settings, counts only when it is Active, as production
 * does when an event carries no sub-status. `lifecycleSec` runs from the
 * job's creation until it is cancelled (or finalized, once that status
 * exists); while the job is open it counts to now.
 */
export function useJobLifecycle(
  job: JobState,
  scheduling: Scheduling,
  /**
   * The job's REAL history, from the database (2026-09-26). Without it the
   * chart starts counting when the page opens, so a job worked three weeks ago
   * reported "0m" in every status.
   */
  seed?: { createdAt: number; rows: { key: string; label: string; periods: LifecyclePeriod[] }[] },
) {
  const createdAt = useRef(seed?.createdAt ?? Date.now()).current;
  const [rows, setRows] = useState<{ key: string; label: string; periods: LifecyclePeriod[] }[]>(() => seed?.rows ?? []);
  const [now, setNow] = useState(() => Date.now());
  const [endedAt, setEndedAt] = useState<number | null>(null);

  const display = displayStatus(job, scheduling);
  // The two ENDS of the lifecycle. Cancelled stops it, and so does Finalized —
  // the doc calls Finalized "a moment, not a span", so the running stretch
  // closes and no new row opens. "Completed" is NOT an end: the job sits in it
  // until it is invoiced / estimated, so it gets a normal row (Daniel,
  // 2026-08-07).
  const isEnded = display === "cancelled" || display === "finalized";
  // The sub-status names its own row; without one the row keeps the general
  // status name, so the row is never nameless.
  const sub = SUBSTATUS_ROWS.includes(job.status) ? (job.subStatus || undefined) : undefined;
  // An "On hold" that waits on something INSIDE the company is a brown row —
  // `displayStatus` already resolves which of the two it is, so this reads it
  // rather than repeating the test (they disagreed until 2026-10-06: the chart
  // split the two, the badge did not).
  const statusKind =
    job.status === "onHold"
      ? display
      : SUBSTATUS_ROWS.includes(job.status)
        ? job.status
        : display;
  const label = sub ?? LABELS[display];
  const key = sub != null ? `${statusKind}:${sub}` : statusKind;

  // A 1-second tick: the open stretch, the lifecycle total and the past-due
  // flip all move on their own.
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  // Close the running stretch and open one for the new status. Cancelled and
  // Finalized end the lifecycle: the last stretch closes and nothing new opens.
  useEffect(() => {
    const at = Date.now();
    setEndedAt(isEnded ? at : null);
    setRows((prev) => {
      // Close whatever is still running (there is at most one).
      const closed = prev.map((row) =>
        row.periods.some((p) => p.end === null)
          ? { ...row, periods: row.periods.map((p) => (p.end === null ? { ...p, end: at } : p)) }
          : row,
      );
      if (isEnded) return closed;
      const existing = closed.find((row) => row.key === key);
      if (existing != null) {
        return closed.map((row) => (row === existing ? { ...row, periods: [...row.periods, { start: at, end: null }] } : row));
      }
      return [...closed, { key, label, periods: [{ start: at, end: null }] }];
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, isEnded]);

  const secondsOf = (periods: LifecyclePeriod[]) =>
    periods.reduce((acc, p) => acc + Math.max(0, (p.end ?? now) - p.start), 0) / 1000;

  // Listed in the designed status order; several sub-statuses of one status are
  // sorted A→Z (Figma "Statuses" 24575-150808).
  const breakdown: LifecycleRow[] = rows
    .map((row) => {
      const kind = row.key.split(":")[0];
      const meta = LIFECYCLE_META[kind] ?? { icon: "circle-dashed", color: "var(--gray-a9)" };
      return { ...row, ...meta, totalSec: secondsOf(row.periods) };
    })
    .sort((a, b) => {
      const byStatus = LIFECYCLE_ORDER.indexOf(a.key.split(":")[0]) - LIFECYCLE_ORDER.indexOf(b.key.split(":")[0]);
      return byStatus !== 0 ? byStatus : a.label.localeCompare(b.label);
    });

  return {
    breakdown,
    billableSec: breakdown
      .filter((r) => {
        const [kind, subName] = r.key.split(":");
        // The sub-status's own parent: both hold kinds share the hold sub-statuses.
        const subStatus =
          subName == null
            ? undefined
            : COMPANY.jobSubStatuses.find(
                (sub) => sub.name === subName && (kind.startsWith("onHold") ? sub.status.startsWith("onHold") : sub.status === kind),
              );
        return subStatus != null ? subStatus.billableTime === true : kind === "active";
      })
      .reduce((acc, r) => acc + r.totalSec, 0),
    lifecycleSec: Math.max(0, (endedAt ?? now) - createdAt) / 1000,
  };
}

// The upcoming job's fixed demo scheduled time ("Scheduled on"). The transition
// timestamps (Started/Active/Cancelled/Unscheduled on) are REAL — captured with
// formatStatusTimestamp when the user clicks the action.
export const STATUS_TS = "Jan 1, 2026 at 12:00 PM";

const TS_DATE = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });
const TS_TIME = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
/** "Jan 1, 2027 at 12:00 PM" — the real moment a status transition happened.
 * NO weekday, and the year ALWAYS (Daniel, 2026-10-04). Also the format of the
 * Job properties module's system stamps (Created at / Last modified). */
export const formatStatusTimestamp = (d: Date) => `${TS_DATE.format(d)} at ${TS_TIME.format(d)}`;

/** The Badge/Avatar status to show — an upcoming job reads "pastDue" once late. */
export function displayStatus(job: JobState, scheduling: Scheduling): BadgeJobStatusStatus {
  if (job.status === "upcoming" && isPastDue(scheduling)) return "pastDue";
  // "On hold" is ONE page status but TWO badges: waiting on US is brown
  // (internal), waiting on the client or a supplier is crimson (external).
  // The SUB-STATUS is what says which, so changing it in "Change job on hold
  // status" has to move the badge with it (Daniel, 2026-10-06 — JOB-1208 kept
  // the crimson badge after switching to an internal reason, because this
  // returned `onHoldExternal` for every held job).
  if (job.status === "onHold") {
    return job.subStatus != null && isInternalOnHold(job.subStatus) ? "onHoldInternal" : "onHoldExternal";
  }
  return job.status;
}

const LABELS: Record<BadgeJobStatusStatus, string> = {
  draft: "Draft",
  unscheduled: "Unscheduled",
  upcoming: "Upcoming",
  pastDue: "Past due",
  active: "Active",
  quickPaused: "Quick-paused",
  onHoldExternal: "On hold",
  onHoldInternal: "On hold",
  completed: "Completed",
  finalized: "Finalized",
  cancelled: "Cancelled",
};

// The statuses whose menu-header caption shows the SUB-status. Only the two
// paused kinds — an ACTIVE job just reads "Active" (Figma 24055-15282, Daniel
// 2026-07-27); upcoming / cancelled / unscheduled show the status label too.
const SUBSTATUS_STATUSES: JobStatus[] = ["quickPaused", "onHold"];

/** The status caption shown in the menu headers — the sub-status wins for
 *  paused jobs; every other status shows its own label. */
export function statusLabel(job: JobState, scheduling: Scheduling): string {
  if (job.subStatus != null && SUBSTATUS_STATUSES.includes(job.status)) return job.subStatus;
  return LABELS[displayStatus(job, scheduling)];
}
