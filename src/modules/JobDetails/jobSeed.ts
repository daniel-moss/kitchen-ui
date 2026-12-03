import { BadgeJobStatusStatus } from "../../components/Badge/BadgeJobStatus";
import { completedAt, historyOf, JOB_SERIES, jobById, JOBS, locationById, locationContactsOf, parentEstimateOf, startedAt } from "../../data/db";
import { users, usersById } from "../../data/users";
import { schedulingActionFields } from "./activityEvents";
import type { ActivityEvent, JobStatusLog } from "./activityEvents";
import { Job } from "../shared/jobRow";

import { Equipment, equipmentPoolOf } from "./equipment";
import { JobLocation, LOCATIONS } from "./jobData";
import { formatStatusTimestamp, JobState, JobStatus } from "./jobState";
import { Scheduling } from "./SchedulingForm";
import type { SignatureResult } from "./SignatureModule";

// SEEDING — the one place that turns a DATABASE job into the starting state of
// the Job Details page.
//
// The page was written for a single hardcoded job (`JOB_ID` in jobData.ts),
// because it was a prototype of ONE screen. In the app it has to serve all 78,
// so every piece of state the page starts with is derived here instead.
//
// Only the SEED lives here. Once the page is open the user's edits own the
// state, exactly as they did in the prototype — this file is never consulted
// again until another job is opened.

/**
 * Database status → the page's lifecycle status.
 *
 * The two vocabularies differ on purpose. The database records what a job IS
 * (including `draft` and `pastDue`, which are a phase and a clock reading);
 * the page records what the TECH can do next, so it treats past due as
 * upcoming (the work has still not started) and splits "on hold" into
 * the reason it is held. A draft stays a draft (2026-12-03: it opens Job
 * Details in its own read-only state). `everStarted` unlocks the timesheet.
 */
export function seedJobState(job: Job): JobState {
  const status = job.status;
  const map: Record<BadgeJobStatusStatus, JobStatus> = {
    draft: "draft",
    unscheduled: "unscheduled",
    upcoming: "upcoming",
    pastDue: "upcoming",
    active: "active",
    quickPaused: "quickPaused",
    onHoldExternal: "onHold",
    onHoldInternal: "onHold",
    completed: "completed",
    finalized: "finalized",
    cancelled: "cancelled",
  };
  const next = map[status];
  // A job that reached any of these has been started at least once, so the
  // timesheet has something to show.
  const everStarted = ["active", "quickPaused", "onHold", "completed", "finalized"].includes(next);

  // The Status module prints these; without them every job showed the
  // prototype's single hardcoded stamp.
  const dbJob = jobById(job.id);
  const started = dbJob == null ? null : startedAt(dbJob);
  const finished = dbJob == null ? null : completedAt(dbJob);
  const changed = job.statusChangedAt;
  // WHEN THE VISIT WAS BOOKED — the history's own move into "upcoming", which
  // is a different moment per job (a job that waited in Unscheduled was booked
  // minutes to hours after it arrived). It is NOT "Scheduled for": that is the
  // visit itself, and the two rows are allowed to disagree (Daniel,
  // 2026-10-06). Until now every one of the 78 jobs printed the same
  // hardcoded "Jan 1, 2026 at 12:00 PM".
  // A DRAFT finished in this session (the store moved it out of "draft") was
  // booked when it was created — its last save.
  const finishedDraft = dbJob?.status === "draft" && job.status !== "draft";
  const booked =
    dbJob == null
      ? null
      : finishedDraft
        ? next === "upcoming"
          ? job.lastModifiedAt
          : null
        : (historyOf(dbJob).transitions.find((t) => t.status === "upcoming")?.at ?? null);

  return {
    status: next,
    everStarted,
    // The job's own reason, so a paused or held job opens NAMING why — the
    // page showed the generic status before (2026-09-28).
    subStatus: job.subStatusName ?? undefined,
    scheduledAt: stamp(booked),
    startedAt: stamp(started),
    activeAt: next === "active" ? stamp(changed) : undefined,
    pausedAt: next === "quickPaused" || next === "onHold" ? stamp(changed) : undefined,
    cancelledAt: next === "cancelled" ? stamp(changed) : undefined,
    // A draft created as Unscheduled entered that status when it was created.
    unscheduledAt: next === "unscheduled" ? stamp(finishedDraft ? job.lastModifiedAt : changed) : undefined,
    completedAt: next === "completed" ? stamp(finished) : undefined,
    // Finalizing is the LAST status change; the completion came before it.
    finalizedAt: next === "finalized" ? stamp(changed) : undefined,
  };
}

/** "Jan 1, 2027 at 12:00 PM" — the Status module's stamp format. ONE source:
 *  `formatStatusTimestamp`, so the seeded stamps and the live ones cannot
 *  drift (no weekday, year always — Daniel, 2026-10-04). */
function stamp(iso: string | null | undefined): string | undefined {
  return iso == null ? undefined : formatStatusTimestamp(new Date(iso));
}

/** The job's schedule, in the form's date + time-string + typed-duration shape. */
export function seedScheduling(job: Job): Scheduling {
  const date = job.scheduledFor == null ? null : new Date(job.scheduledFor);
  const total = job.durationMinutes ?? 0;
  return {
    date,
    // An UNSCHEDULED job has no time either. It used to seed "9:00 AM", which
    // the Scheduling module then showed on its own while the edit form opened
    // on "Unschedule" — the job had a time but no date (Daniel's JOB-1063
    // report, 2026-10-04). The save path has always written "" here.
    time:
      date == null
        ? ""
        : // A narrow no-break space is what Intl puts before AM/PM; the form's
          // options use a plain space, so it would never match.
          date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).replace(/ /g, " "),
    hours: String(Math.floor(total / 60)),
    minutes: String(total % 60).padStart(2, "0"),
  };
}

/**
 * The job's service location, as the page's own location record.
 *
 * The page's pool (`LOCATIONS`) is the database's locations re-keyed with pool
 * ids, so the match is by address — the one field both carry unchanged.
 */
export function seedLocation(job: Job): JobLocation {
  const dbLocation = locationById(job.locationId);
  if (dbLocation == null) return LOCATIONS[0];
  const found = LOCATIONS.find((row) => row.name === (dbLocation.name ?? "") && row.address.startsWith(dbLocation.street));
  return found ?? LOCATIONS.find((row) => row.address.startsWith(dbLocation.street)) ?? LOCATIONS[0];
}

/**
 * The equipment pool this job can pick from — its LOCATION's, because
 * equipment belongs to a place.
 */
export function seedEquipmentPool(job: Job): Equipment[] {
  return equipmentPoolOf(job.locationId);
}

/**
 * The equipment this job actually services. It comes off the DATABASE job
 * (the list's own `Job` shape does not carry it — a list has no column for
 * equipment), filtered to the pool so an unknown id is dropped rather than
 * rendered as a blank row.
 */
export function seedEquipmentIds(job: Job): string[] {
  const dbJob = jobById(job.id);
  if (dbJob == null) return [];
  const known = new Set(equipmentPoolOf(job.locationId).map((piece) => piece.id));
  return dbJob.equipmentIds.filter((id: string) => known.has(id));
}

// ---- the timesheet ---------------------------------------------------------

/** The shape the Timesheet panel stores a session in. */
export interface SeededSession {
  id: number;
  startLabel: string;
  month: string;
  day: string;
  dateLabel: string;
  weekdayLabel?: string;
  active: boolean;
  endLabel?: string;
  endDateLabel?: string;
  endWeekdayLabel?: string;
  durationSec: number;
  category?: string;
  userId: number;
}

const time = (d: Date) => d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).replace(/\u202f/g, " ");
const longDate = (d: Date) => d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
const weekday = (d: Date) => d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

/** What the Timesheet shows a category as. */
const CATEGORY_LABEL: Record<string, string> = { travel: "Travelling", labor: "Working", break: "Break" };

/**
 * The job's tracked time, from its generated history — so a completed job
 * opens with the work already on the timesheet instead of an empty tab.
 */
export function seedSessions(job: Job): SeededSession[] {
  const dbJob = jobById(job.id);
  if (dbJob == null) return [];
  return historyOf(dbJob).sessions.map((session, index) => {
    const start = new Date(session.start);
    const end = session.end == null ? null : new Date(session.end);
    const sameDay = end != null && end.toDateString() === start.toDateString();
    return {
      id: index + 1,
      userId: session.userId,
      startLabel: time(start),
      month: start.toLocaleDateString("en-US", { month: "short" }).toUpperCase(),
      day: String(start.getDate()),
      dateLabel: longDate(start),
      weekdayLabel: weekday(start),
      active: end == null,
      endLabel: end == null ? undefined : time(end),
      endDateLabel: end == null || sameDay ? undefined : longDate(end),
      endWeekdayLabel: end == null || sameDay ? undefined : weekday(end),
      durationSec: end == null ? 0 : Math.round((end.getTime() - start.getTime()) / 1000),
      category: CATEGORY_LABEL[session.category],
    };
  });
}

/** Who tracked time on this job — the Timesheet groups by person. */
export const seedSessionUsers = (job: Job): number[] => {
  const ids = new Set(seedSessions(job).map((s) => s.userId));
  return [...ids].filter((id) => usersById.has(id));
};

// ---- the activity log ------------------------------------------------------

// Each job status owns its log glyph — solid, in its own color (Figma
// 24512-62842). Kept in step with JOB_GLYPH in JobDetails.tsx.
const GLYPH: Record<string, { icon: string; color: string; rotate?: number }> = {
  // gray-a9 like every status glyph (Figma 30872-58499, 2026-12-03).
  draft: { icon: "circle-dashed", color: "var(--gray-a9)" },
  unscheduled: { icon: "circle-dashed", color: "var(--violet-a9)" },
  upcoming: { icon: "circle-half-stroke", color: "var(--blue-a9)", rotate: 180 },
  pastDue: { icon: "circle-exclamation", color: "var(--tomato-a9)" },
  active: { icon: "circle-play", color: "var(--jade-9)" },
  quickPaused: { icon: "circle-pause", color: "var(--amber-9)" },
  onHoldExternal: { icon: "circle-stop", color: "var(--crimson-9)" },
  onHoldInternal: { icon: "circle-stop", color: "var(--brown-9)" },
  completed: { icon: "circle-check", color: "var(--orange-9)" },
  finalized: { icon: "circle-check", color: "var(--jade-9)" },
  cancelled: { icon: "circle-xmark", color: "var(--gray-a8)" },
};

/** Nobody did it — the clock did (Past due), or the system (Finalized). */
const SYSTEM = { id: -1, firstName: "Roopairs", lastName: "", name: "Roopairs", avatar: "" };

/** The sentence each transition writes, in the log's alternating parts. */
function sentence(status: string, note: string | undefined): Omit<JobStatusLog, "icon" | "color"> {
  switch (status) {
    case "pastDue":
      // Roopairs is the actor (Figma 30697-35933); the log's time is when.
      return { text: " marked the job ", value: "Past due" };
    case "active":
      return { text: " started the job" };
    case "quickPaused":
      return { text: " paused the job", reason: note, reasonTitle: "Pause reason" };
    case "onHoldExternal":
    case "onHoldInternal":
      return { text: " put the job on hold", reason: note, reasonTitle: "Hold reason" };
    case "completed":
      return { text: " completed the job" };
    case "finalized":
      return { text: " finalized the job" };
    case "cancelled":
      return { text: " cancelled the job", reason: note, reasonTitle: "Cancellation reason" };
    default:
      return { text: ` moved the job to ${status}` };
  }
}

/**
 * The job's activity log, from its generated history — so a job that was
 * worked weeks ago opens with that story instead of one "created the job"
 * stamped at mount.
 *
 * Only the LIFECYCLE is seeded. Module edits (scheduling, assignees, forms)
 * are logged live as the user makes them, exactly as before.
 */
export function seedActivity(job: Job): ActivityEvent[] {
  const dbJob = jobById(job.id);
  if (dbJob == null) return [];

  // What the job was created from (Figma 24433-52739). Production allows only
  // one: a job with a parent estimate or a recall cannot start a series.
  const parentEstimate = parentEstimateOf(dbJob.id);
  const createdVia: ActivityEvent["createdVia"] =
    dbJob.seriesId != null
      ? { kind: "series", id: dbJob.seriesId }
      : parentEstimate != null
        ? { kind: "estimate", id: parentEstimate.id }
        : dbJob.recallToId != null
          ? { kind: "recall", id: dbJob.recallToId }
          : undefined;
  // A rolling series makes its next jobs by itself, so "Roopairs" created
  // them. Its FIRST job — the earliest visit — was created by a person, and
  // so is every job of an upfront series (all made when the series was set up).
  const series = dbJob.seriesId == null ? undefined : JOB_SERIES.find((row) => row.id === dbJob.seriesId);
  const firstOfSeries = JOBS.filter((row) => row.seriesId === dbJob.seriesId && row.scheduledFor != null).sort((a, b) =>
    (a.scheduledFor ?? "").localeCompare(b.scheduledFor ?? "")
  )[0];
  const createdBySystem = series?.type === "rolling" && firstOfSeries?.id !== dbJob.id;

  // The log starts at the REAL creation (Daniel, 2026-11-27). The generated
  // history opens with a draft — the call being taken — and drafts are not
  // logged, so the creation is the transition after it. A job created WITH a
  // date was born Upcoming: production logs only "Created" for it, so that
  // transition writes nothing more. A job created without a date that got one
  // later writes the "scheduled the job" status log with its form fields. The
  // starting Unscheduled status is not an event, so it writes nothing.
  const transitions = historyOf(dbJob).transitions;
  const creation = transitions[1] ?? transitions[0];
  const actorOf = (t: (typeof transitions)[number]) =>
    // Past due is the clock and Finalized is the system — neither is a person.
    t.byUserId == null || t.status === "finalized" ? SYSTEM : usersById.get(t.byUserId) ?? users[0];

  // A DRAFT is not created yet, so it has no "Created" log (2026-12-03, Figma
  // 30872-58499 / 30872-58512): "saved the job as draft" for its first save,
  // then "updated the draft job" for a later one (the demo has one save after
  // the first at most — its last-modified date). Finishing the draft writes
  // the usual "Created" log.
  //
  // `job` is the STORE's copy: a draft re-saved in this session ("Resume draft"
  // → "Save as draft") has a later last-modified date, and one finished in
  // this session ("Create") has left "draft" — it ends with the Created log,
  // by the viewer (Lorne Riddle), at that last save.
  if (dbJob.status === "draft") {
    const author = actorOf(transitions[0]);
    const viewer = usersById.get(1) ?? users[0];
    const drafted: ActivityEvent[] = [
      { id: 1, kind: "jobStatus", date: new Date(dbJob.createdAt), user: author, jobStatus: { ...GLYPH.draft, text: " saved the job as draft" } },
    ];
    // The database's own later save.
    if (dbJob.lastModifiedAt > dbJob.createdAt) {
      drafted.push({ id: 2, kind: "jobStatus", date: new Date(dbJob.lastModifiedAt), user: author, jobStatus: { ...GLYPH.draft, text: " updated the draft job" } });
    }
    // A save in THIS session, by the viewer: still a draft → "updated the
    // draft job"; finished → the Created log.
    if (job.lastModifiedAt !== dbJob.lastModifiedAt) {
      const at = new Date(job.lastModifiedAt);
      drafted.push(
        job.status === "draft"
          ? { id: drafted.length + 1, kind: "jobStatus", date: at, user: viewer, jobStatus: { ...GLYPH.draft, text: " updated the draft job" } }
          : { id: drafted.length + 1, kind: "created", date: at, user: viewer },
      );
    }
    return drafted;
  }

  const events: ActivityEvent[] = [
    {
      id: 1,
      kind: "created",
      date: new Date(creation.at),
      user: createdBySystem ? SYSTEM : actorOf(creation),
      createdVia,
    },
  ];
  const team = dbJob.assigneeIds.flatMap((id) => {
    const user = usersById.get(id);
    return user == null ? [] : [{ name: user.name, avatar: user.avatar }];
  });
  const booked = seedScheduling(job);

  transitions.slice(2).forEach((t, index) => {
    const at = new Date(t.at);
    const base = { id: index + 2, date: at, user: actorOf(t) };
    if (t.status === "upcoming") {
      events.push({
        ...base,
        kind: "jobStatus",
        jobStatus: { ...GLYPH.upcoming, text: " scheduled the job" },
        changes: schedulingActionFields({ ...booked, date: null, time: "" }, booked, [], team),
      });
      return;
    }
    // The signature is taken in the Complete flow just before the job
    // completes, so its log comes first (Figma "Job Actions" 24592-40478).
    const signature = t.status === "completed" ? seedSignature(job) : undefined;
    if (signature != null && signature.state !== "bypassed") {
      events.push({
        ...base,
        date: new Date(at.getTime() - 60_000),
        kind: "jobStatus",
        jobStatus:
          signature.state === "collected"
            ? { icon: "signature", color: "", text: " collected the signature" }
            : { icon: "signature", color: "", text: " skipped the signature", reason: signature.skipReason, reasonTitle: "Skip reason" },
      });
    }
    events.push({ ...base, kind: "jobStatus", jobStatus: { ...(GLYPH[t.status] ?? GLYPH.draft), ...sentence(t.status, t.note) } });
  });
  // Ids follow the final order (a signature log adds an event).
  return events.map((event, index) => ({ ...event, id: index + 1 }));
}

// ---- the lifecycle breakdown -----------------------------------------------

/** One status stretch on the "Time in statuses" chart. */
export interface SeededLifecycle {
  /** When the job was created — the denominator of "Lifecycle time". */
  createdAt: number;
  rows: { key: string; label: string; periods: { start: number; end: number | null }[] }[];
}

/** Transition status → the lifecycle chart's row key (LIFECYCLE_META). */
const ROW_KEY: Record<string, string | null> = {
  draft: null, // the chart starts once the job exists
  unscheduled: "unscheduled",
  upcoming: "upcoming",
  pastDue: "pastDue",
  active: "active",
  quickPaused: "quickPaused",
  onHoldExternal: "onHold",
  onHoldInternal: "onHoldInternal",
  completed: "completed",
  finalized: "finalized",
  cancelled: null, // cancelled ENDS the lifecycle rather than occupying it
};

const ROW_LABEL: Record<string, string> = {
  unscheduled: "Unscheduled",
  upcoming: "Upcoming",
  pastDue: "Past due",
  active: "Active",
  quickPaused: "Quick-paused",
  onHold: "On hold",
  onHoldInternal: "On hold",
  completed: "Completed",
  finalized: "Finalized",
};

/**
 * How long the job spent in each status, from its real transitions.
 *
 * Without this the chart starts counting when the PAGE opens, so a job worked
 * three weeks ago reported "0m" in every status.
 */
export function seedLifecycle(job: Job): SeededLifecycle | undefined {
  const dbJob = jobById(job.id);
  if (dbJob == null) return undefined;
  const transitions = historyOf(dbJob).transitions;
  if (transitions.length === 0) return undefined;

  const createdAt = new Date(transitions[0].at).getTime();
  const ended = job.status === "cancelled" || job.status === "finalized";
  const rows: SeededLifecycle["rows"] = [];

  transitions.forEach((t, index) => {
    const key = ROW_KEY[t.status];
    if (key == null) return;
    const start = new Date(t.at).getTime();
    const nextAt = transitions[index + 1]?.at;
    // The last stretch stays OPEN unless the job's life has ended.
    const end = nextAt != null ? new Date(nextAt).getTime() : ended ? new Date(job.lastModifiedAt).getTime() : null;
    const row = rows.find((r) => r.key === key);
    if (row != null) row.periods.push({ start, end });
    else rows.push({ key, label: ROW_LABEL[key] ?? key, periods: [{ start, end }] });
  });

  return { createdAt, rows };
}

// ---- the signature ---------------------------------------------------------

/**
 * The customer's sign-off, for a job that is already finished.
 *
 * A job completed weeks ago should have one on file — it is collected at the
 * end of the visit, so arriving at a finalized job with "Not collected" reads
 * as a gap in the record rather than as a job nobody signed for.
 *
 * Some are SKIPPED, because that is what happens: the manager is off shift and
 * the tech completes the job anyway. Deterministic per job, so a demo always
 * shows the same ones.
 *
 * Unfinished jobs get nothing. The signature belongs to the completion, and
 * the Complete-job flow collects it live.
 */
export function seedSignature(job: Job): SignatureResult | undefined {
  if (!["completed", "finalized"].includes(job.status)) return undefined;

  const dbJob = jobById(job.id);
  const done = dbJob == null ? null : completedAt(dbJob);
  if (done == null) return undefined;
  const date = new Date(done);

  // Roughly one job in six is completed without a signature.
  const hash = [...job.id].reduce((n, ch) => n + ch.charCodeAt(0), 0);
  if (hash % 6 === 0) {
    return {
      state: "skipped",
      skipReason: ["Customer unavailable at sign-off.", "Manager off shift — signature to follow.", "Site closed on completion."][hash % 3],
      date,
    };
  }

  // The person on site: the location's own contact, which is who a tech
  // actually hands the tablet to.
  const contact = locationContactsOf(job.locationId)[hash % Math.max(1, locationContactsOf(job.locationId).length)];
  return { state: "collected", signedBy: contact?.name ?? "Site manager", date };
}
