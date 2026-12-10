import { IconPack } from "../../components/Icon/Icon.types";
import { BRANCHES, CLIENTS as DB_CLIENTS } from "../../data/db";
import { User, users } from "../../data/users";
import { BILLING_INTENTION_LABELS } from "../shared/BillingIntentionFields";
import { Billing, billingClientName } from "./BillingForm";
import { DATE_RECEIVED_FORMAT, JobProperties } from "../shared/jobProperties";
import { jobSourceLabelById } from "../shared/jobSources";
import { durationLabel, Scheduling, scheduledForLabel } from "./SchedulingForm";
import { jobTypeIcon, jobTypeLabel } from "./jobWalk";
import { PRIORITIES, ServiceValues } from "./ServiceForm";
import { Equipment, EQUIPMENT_POOL, equipmentSentenceName } from "./equipment";

// Activity events for the Activity tab. PROTOTYPE-LOCAL on purpose (Daniel,
// 2026-08-02): we are exploring how update logs should read, so none of this
// touches the DS ActivityLog components.

/**
 * The glyph a value carries in the product (Type and Priority have one; a plain
 * text value does not). `color` is the icon's own tint — it is dropped on the
 * OLD side, which always renders muted.
 */
export interface ValueIcon {
  icon: string;
  pack: IconPack;
  color?: string;
}

/** A person inside a log value — rendered as an xxs avatar plus their name. */
export interface LogPerson {
  name: string;
  avatar: string;
  /** A client, not a person — the value gets the client avatar of this type. */
  clientType?: "business" | "individual";
}

/** A client as a log value (its avatar follows the client's type); none for "". */
export const clientValue = (name: string): LogPerson[] | undefined => {
  if (name === "") return undefined;
  const client = DB_CLIENTS.find((row) => row.name === name);
  return [{ name, avatar: "", clientType: client?.clientType === "Individual" ? "individual" : "business" }];
};

/** One changed field inside an update event. */
export interface FieldChange {
  /** The field's name as the form labels it, e.g. "Reason for call". */
  label: string;
  /** The value before the change. "" = the field was empty. */
  oldValue: string;
  /** The value after the change. "" = the field was cleared. */
  newValue: string;
  /** A TextArea-backed field — its values get the stacked "old ↓ new" layout. */
  longText?: boolean;
  /** Only for values that come with a glyph — left out otherwise. */
  oldIcon?: ValueIcon;
  newIcon?: ValueIcon;
  /**
   * People-valued fields (Assignees): each name renders with its own avatar.
   * When set, these REPLACE `oldValue`/`newValue` on screen — the strings stay
   * as the plain-text form the diff compares.
   */
  oldPeople?: LogPerson[];
  newPeople?: LogPerson[];
  /**
   * The field did NOT change — an action log (Scheduled / Rescheduled) lists
   * every field of its form, and an unchanged one shows its value only (DS doc
   * "Sub-logs"). `newValue` / `newPeople` carry that value.
   */
  unchanged?: boolean;
  /** Only removed, nothing replaces it (a location change's Forms): the old
   *  value struck through, with no arrow (Figma 30697-49710). */
  removedOnly?: boolean;
}

// The job walk version (TEMPORARY) names "new" "Service" and adds "Job walk"
// — see jobWalk.tsx.
const TYPE_ICON = (value: string, withJobWalk = false): ValueIcon => ({
  icon: jobTypeIcon(value, withJobWalk),
  pack: "regular",
});

const PRIORITY_ICON = (value: string): ValueIcon | undefined => {
  const priority = PRIORITIES.find((p) => p.value === value);
  return priority ? { icon: priority.icon, pack: priority.pack, color: priority.color } : undefined;
};

export interface ActivityEvent {
  id: number;
  kind:
    | "created"
    | "updated"
    | "equipment"
    | "contact"
    | "labels"
    // The Service location change (Figma 30697-49710) and what it cleared.
    | "location"
    // Time-tracking events (Figma 24453-26325): the tech's check-in / check-out
    // and status switches, plus the three time-session edits.
    | "checkin"
    | "checkout"
    | "status"
    | "sessionAdded"
    | "sessionUpdated"
    | "sessionDeleted"
    // The job's own lifecycle: started / paused / resumed / cancelled
    // (Figma 24512-62842).
    | "jobStatus"
    // The Scheduling (Figma 24522-89331) and Assignees (24522-89736) modules.
    // Both are MODULE logs: a plain regular gray-12 glyph, not the job-status
    // colors.
    | "scheduling"
    | "assignees"
    // What the job was turned into once it was completed — the invoice /
    // estimate / recall it spawned and the two "marked as" actions
    // (Figma 24592-40478). Module logs too.
    | "createdFrom"
    // The "Forms" module (Figma 24592-40934): add / remove / rename /
    // visibility / complete / save, all on the `clipboard-list` glyph.
    | "forms"
    // The "Files" module (Figma 24453-26236): add / remove / visibility.
    | "files"
    // The Charges modules — labor rates, products, other charges, discounts
    // (Figma 30697-33457 / 35987 / 36034 / 36081): add / remove / update.
    | "charges"
    // The job summary sent to the client (Figma 24592-40478 "Summary Sent").
    | "summarySent";
  date: Date;
  user: User;
  /** Update events only — the changed fields, in form order. */
  changes?: FieldChange[];
  /**
   * Equipment events only — the "Make equipment required" switch (Figma
   * 24450-60498): true → "made equipment required", false → "made equipment
   * optional". Set instead of `added` / `removed`.
   */
  equipmentRequired?: boolean;
  /** Equipment AND label events — what was put on / taken off the job. */
  added?: string[];
  removed?: string[];
  /** Contact events only — the role slot, e.g. "Job reporter". */
  role?: string;
  /** Contact events only — who held the slot before / after. `null` = nobody,
   *  which is what tells added / updated / removed apart. */
  contactBefore?: string | null;
  contactAfter?: string | null;
  /** Contact events only — their photos, shown as an xxs avatar by the name. */
  contactBeforeAvatar?: string;
  contactAfterAvatar?: string;
  /** Check-in and status events — the tech status the log names. */
  status?: string;
  /**
   * Session events — the session's range, `"Mon, Jan 1 at 11:30 AM → Mon, Jan 1
   * at 2:30 PM"`. It is written after the session's `status` (which brings its
   * own icon): the added and updated logs show it as it is now, the deleted log
   * strikes it through.
   */
  sessionRange?: string;
  /**
   * Session events only — WHOSE session it is, when it is not the person who
   * acted (an admin adding / editing / deleting a tech's time): "… time
   * session for [avatar] Kate Charles …" (Figma 24453-26325).
   */
  forPerson?: LogPerson;
  /**
   * The SYSTEM's check-out (Roopairs, when a job is completed): everyone it
   * checked out, each with their avatar.
   */
  checkedOut?: LogPerson[];
  /** Job-status events — the timeline glyph and the sentence, in parts. */
  jobStatus?: JobStatusLog;
  /**
   * The "created" event only — the object the job came from (Figma
   * 24433-52739): a job series, an estimate, or the job it recalls. Unset = a
   * job created on its own. Production never combines them.
   */
  createdVia?: { kind: "series" | "estimate" | "recall"; id: string };
  /**
   * A Scheduling module EDIT (no `jobStatus`, only `changes`) — the timeline
   * glyph of its update log: `hourglass` for Est. duration alone, else
   * `calendar-lines-pen` (Figma 24522-89331).
   */
  symbolIcon?: string;
  /**
   * "summarySent" only — who got the summary, per channel (each contact with
   * their phone / e-mail), the client it went to, and the message.
   */
  summary?: {
    client: string;
    text: (LogPerson & { detail: string })[];
    email: (LogPerson & { detail: string })[];
    message: string;
  };
}

/**
 * One job-lifecycle sentence (Figma 24512-62842). The parts alternate between
 * the muted narration and the emphasised values:
 *   "{user}" + text + **value** + tailText + **tailValue**
 * e.g. " scheduled the job for " / "Monday, January 1 at 12:00 AM for 2 hr " /
 * "with assigned " / "Ana Roy, Seb Ronin".
 */
export interface JobStatusLog {
  /** The status glyph: circle-play / circle-pause / circle-stop / … */
  icon: string;
  /**
   * The glyph's own color token — every JOB STATUS has one (Figma
   * 24512-62842) and renders solid. `""` = a module log: regular weight,
   * plain gray-12 (Scheduling / Assignees).
   */
  color: string;
  /** The glyph's turn in degrees — Upcoming's `circle-half-stroke` is 180 (Figma 30657-47817). */
  rotate?: number;
  text: string;
  /** An emphasised field name that closes with a colon, e.g. "Est. duration". */
  label?: string;
  /** The value that is GONE — struck through (an old duration, a cleared slot). */
  strikeValue?: string;
  value?: string;
  /**
   * Render `value` as a LINK to the object it names — underlined (Figma
   * 24592-40478 writes INV-10001 / EST-10001 / JOB-10001 that way). Those
   * objects do not exist in the prototype, so it does not navigate.
   */
  valueLink?: boolean;
  tailText?: string;
  tailValue?: string;
  /** Render `tailValue` struck through (the unassigned half of an Assignees log). */
  tailStrike?: boolean;
  /** The tail value's own icon — a file's visibility (lock / globe). */
  tailIcon?: ValueIcon;
  /**
   * PEOPLE as the value instead of `value` / `tailValue` — each name renders
   * with its xxs avatar, like every other person in a log (Assignees, Daniel
   * 2026-08-05).
   */
  people?: LogPerson[];
  tailPeople?: LogPerson[];
  /**
   * The free-text reason the user typed. It turns the log into an accordion
   * whose single sub-log is `reasonTitle` over this text (Figma 24515-63361 /
   * 63391 / 63421 / 63451).
   */
  reason?: string;
  /** "Start reason" / "Pause reason" / "Resume reason" / "Cancellation reason". */
  reasonTitle?: string;
}

/**
 * What changed between two equipment selections. The Equipment form applies a
 * whole session of edits at once, so ONE change can add and remove several
 * pieces together — the log reads "added A, B and removed C, D" (Figma
 * 24450-60498).
 */
export function diffEquipment(
  before: string[],
  after: string[],
  // The LIVE pool — the New-equipment form appends to it, so the caller passes
  // its own copy instead of this module reading the initial one.
  pool: Equipment[] = EQUIPMENT_POOL
): { added: string[]; removed: string[] } {
  const name = (id: string) => {
    const equipment = pool.find((e) => e.id === id);
    return equipment != null ? equipmentSentenceName(equipment) : undefined;
  };
  const names = (ids: string[]) => ids.map(name).filter((n): n is string => n != null);

  return {
    added: names(after.filter((id) => !before.includes(id))),
    removed: names(before.filter((id) => !after.includes(id))),
  };
}

// The Service module's fields in the order the FORM shows them. The sub-logs
// follow this order, not the order the user happened to edit them in.
const SERVICE_FIELDS: {
  key: keyof ServiceValues;
  label: string;
  longText?: boolean;
  format?: (value: string, withJobWalk: boolean) => string;
  /** Only Type and Priority carry a glyph — the rest are plain text. */
  icon?: (value: string, withJobWalk: boolean) => ValueIcon | undefined;
}[] = [
  { key: "reason", label: "Reason for call", longText: true },
  { key: "type", label: "Type", format: jobTypeLabel, icon: TYPE_ICON },
  { key: "recallTo", label: "Recall to" },
  { key: "service", label: "Service" },
  { key: "priority", label: "Priority", icon: PRIORITY_ICON },
  { key: "tech", label: "Tech instructions", longText: true },
];

// The Job-properties fields in the order the FORM shows them. Daniel,
// 2026-08-03: this module logs exactly like Service, so the same update-log
// rules apply (one field → a plain row, several → the module accordion).
// None of them carries a glyph — Source and Received by show AVATARS in the
// module, and `ValueIcon` is icon-only, so the log writes their names plainly.
const JOB_PROPERTY_FIELDS: { key: keyof JobProperties; label: string; format?: (value: JobProperties[keyof JobProperties]) => string }[] = [
  { key: "jobId", label: "Job ID" },
  { key: "branchId", label: "Branch", format: (v) => BRANCHES.find((branch) => branch.id === v)?.name ?? "" },
  { key: "sourceId", label: "Source", format: (v) => jobSourceLabelById(String(v)) },
  { key: "sourceRef", label: "Source ID" },
  { key: "dateReceived", label: "Date received", format: (v) => (v instanceof Date ? DATE_RECEIVED_FORMAT.format(v) : "") },
  { key: "receivedById", label: "Received by", format: (v) => users.find((u) => u.id === v)?.name ?? "" },
];

/** The Job-properties fields that changed, in form order. Empty when nothing changed. */
export function diffJobProperties(before: JobProperties, after: JobProperties): FieldChange[] {
  const changes: FieldChange[] = [];

  for (const field of JOB_PROPERTY_FIELDS) {
    const format = field.format ?? ((value: JobProperties[keyof JobProperties]) => String(value ?? ""));
    const from = before[field.key] == null ? "" : format(before[field.key]);
    const to = after[field.key] == null ? "" : format(after[field.key]);
    if (from === to) continue;
    changes.push({ label: field.label, oldValue: from, newValue: to });
  }

  return changes;
}

/**
 * The Scheduling fields that changed, in FORM order (Daniel, 2026-08-04 —
 * same pattern as Service / Job properties). The form groups its inputs, so
 * the log follows the LABELS the user sees, not the raw state: the date and
 * the time share one "Scheduled for" field (Daniel, 2026-11-27 — was "Date & time"), the hours and minutes share one
 * "Est. duration" (renamed with the field, 2026-09-14). A field with nothing
 * in it reads as "No value".
 */
export function diffScheduling(before: Scheduling, after: Scheduling): FieldChange[] {
  const changes: FieldChange[] = [];

  // Only a set DATE makes the pair a real value — the time alone says nothing
  // (unscheduling clears the date and leaves the time behind).
  const dateTime = (s: Scheduling) => (s.date != null ? scheduledForLabel(s) : "");
  if (dateTime(before) !== dateTime(after)) {
    changes.push({ label: "Scheduled for", oldValue: dateTime(before), newValue: dateTime(after) });
  }

  // durationLabel renders an empty duration as "0 min"; the log wants the
  // "No value" placeholder instead.
  const duration = (s: Scheduling) => {
    const total = (parseInt(s.hours, 10) || 0) * 60 + (parseInt(s.minutes, 10) || 0);
    return total === 0 ? "" : durationLabel(s.hours, s.minutes);
  };
  if (duration(before) !== duration(after)) {
    changes.push({ label: "Est. duration", oldValue: duration(before), newValue: duration(after) });
  }

  return changes;
}

/**
 * The sub-logs of a Schedule / Reschedule / Unschedule STATUS log (Figma
 * 30657-47817): EVERY field of the form — Scheduled for, Est. duration,
 * Assignees — each marked `unchanged` when it did not move (DS doc
 * "Sub-logs"). The reason, when the action has one, is added by the caller.
 * Assignee lists stay comma-only here (a sub-log value, not a sentence).
 */
export function schedulingActionFields(was: Scheduling, next: Scheduling, teamWas: LogPerson[], teamNext: LogPerson[]): FieldChange[] {
  const duration = (s: Scheduling) => {
    const total = (parseInt(s.hours, 10) || 0) * 60 + (parseInt(s.minutes, 10) || 0);
    return total === 0 ? "" : durationLabel(s.hours, s.minutes);
  };
  const names = (team: LogPerson[]) => team.map((p) => p.name).join(", ");
  const field = (label: string, oldValue: string, newValue: string, extra: Partial<FieldChange> = {}): FieldChange => ({
    label,
    oldValue,
    newValue,
    unchanged: oldValue === newValue,
    ...extra,
  });
  return [
    field("Scheduled for", scheduledForLabel(was), scheduledForLabel(next)),
    field("Est. duration", duration(was), duration(next)),
    field("Assignees", names(teamWas), names(teamNext), { oldPeople: teamWas, newPeople: teamNext }),
  ];
}

/**
 * The Billing-intention fields that changed. Same pattern as Service and Job
 * properties (Daniel, 2026-08-03), so the ActivityUpdateLog rules apply: one
 * field reads as a plain row, both give the module accordion. "Billing client"
 * only exists while the intention is "Bill to different client".
 */
export function diffBilling(before: Billing, after: Billing): FieldChange[] {
  const changes: FieldChange[] = [];

  if (before.intention !== after.intention) {
    changes.push({
      label: "Billing intention",
      oldValue: BILLING_INTENTION_LABELS[before.intention],
      newValue: BILLING_INTENTION_LABELS[after.intention],
    });
  }

  const fromClient = before.intention === "differentClient" ? billingClientName(before.billingClientId) : "";
  const toClient = after.intention === "differentClient" ? billingClientName(after.billingClientId) : "";
  if (fromClient !== toClient) {
    // A client value carries the client avatar (Daniel, 2026-11-29).
    changes.push({ label: "Billing client", oldValue: fromClient, newValue: toClient, oldPeople: clientValue(fromClient), newPeople: clientValue(toClient) });
  }

  return changes;
}

/** The Service fields that changed, in form order. Empty when nothing changed. */
export function diffServiceValues(before: ServiceValues, after: ServiceValues, withJobWalk = false): FieldChange[] {
  const changes: FieldChange[] = [];

  for (const field of SERVICE_FIELDS) {
    const from = before[field.key] ?? "";
    const to = after[field.key] ?? "";
    if (from === to) continue;

    const format = field.format ?? ((value: string) => value);
    changes.push({
      label: field.label,
      oldValue: from === "" ? "" : format(from, withJobWalk),
      newValue: to === "" ? "" : format(to, withJobWalk),
      longText: field.longText,
      // An empty side has no value, so it has no glyph either.
      oldIcon: from === "" ? undefined : field.icon?.(from, withJobWalk),
      newIcon: to === "" ? undefined : field.icon?.(to, withJobWalk),
    });
  }

  return changes;
}
