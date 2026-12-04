import { Job } from "../../../data/db/types";

/** "jobWalk" exists only with `withJobWalk` (temporary, see below). */
export type JobType = "new" | "recall" | "jobWalk";

export interface JobTypeSelection {
  /** null until the user picks (no default in the design). */
  type: JobType | null;
  /** The recalled job — only meaningful for type "recall". */
  recallJobId: string | null;
}

/**
 * The object a job is created OUT OF (Job walk Figma 24579-37048 / 24579-37912,
 * 2026-12-04). It picks the type and locks the other options: an estimate →
 * "new" (Service); "Create recall" on a job → "recall" to that job.
 */
export type JobOrigin = { kind: "estimate"; estimateId: string } | { kind: "recall"; jobId: string };

/** The type an origin starts the form with (none = no default). */
export const jobTypeFromOrigin = (origin?: JobOrigin): JobTypeSelection =>
  origin?.kind === "estimate"
    ? { type: "new", recallJobId: null }
    : origin?.kind === "recall"
      ? { type: "recall", recallJobId: origin.jobId }
      : { type: null, recallJobId: null };

export interface TypeModuleProps {
  value: JobTypeSelection;
  onChange: (value: JobTypeSelection) => void;
  /**
   * Picking a recall job ADDS its equipment to the job's picks — it never
   * clears what is already selected (the dev notes).
   */
  onAddEquipment: (equipmentIds: string[]) => void;
  /**
   * Picking a recall job pre-fills the Job contacts — EMPTY fields only,
   * never overwriting silently (the dev notes).
   */
  onPrefillContacts?: (job: Job) => void;
  /** The picked location's db id — recall candidates live there. */
  locationId?: string;
  /** The picked service's name — one half of the possible-recalls match. */
  serviceName?: string;
  /** The current equipment picks — the other half of the match. */
  equipmentIds: string[];
  /** Mobile presentation (drawer list; Set-as-recall becomes an IconButton). */
  mobile: boolean;
  /**
   * The step tried to advance: a missing Type turns the radios error with
   * "Choose Type" (Figma, 2026-12-04), and Recall without a job turns
   * "Recall to" error with "Choose Recall to". Type is REQUIRED to go on (Daniel, 2026-12-03) — only
   * "Save as draft" may leave it unset.
   */
  showErrors?: boolean;
  /**
   * TEMPORARY job walk version (Daniel, 2026-12-04): the radios become
   * Service · Job walk · Recall ("Service" is the "new" value). A job walk can
   * never be a recall, nor a recall target. Off = today's New · Recall.
   */
  withJobWalk?: boolean;
  /**
   * The job is created out of an estimate or another job: a neutral help text
   * names it, the picked option stays, the others are disabled, and "Possible
   * recalls" hides. A recall shows its job as a read-only "Recall to" card.
   */
  origin?: JobOrigin;
}
