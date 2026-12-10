import { BRANCHES, COMPANY, JOBS } from "../../data/db";

import { jobSourceById } from "./jobSources";

// The "Job properties" values and rules, shared by the New job form and the
// Job Details edit form (Figma 17166-48347).

export interface JobProperties {
  /** The custom Job ID (the field shows only when the company's mode is "manual"). */
  jobId: string;
  /** null until picked; pre-selected when the company has exactly one branch. */
  branchId: string | null;
  /** A source id — built-in or created by the company. */
  sourceId: string;
  /** The "Source ID" input (exists only when the source requires one). */
  sourceRef: string;
  dateReceived: Date | null;
  receivedById: number | null;
  /** The job's own ID in the database — the duplicate check skips it. Unset for a new job. */
  ownJobId?: string;
}

export const JOB_ID_MAX_LENGTH = 15;
export const SOURCE_REF_MAX_LENGTH = 25;

/** "January 1, 2027" — this date's one format, in the fields and in the module. */
export const DATE_RECEIVED_FORMAT = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric" });

export const showsJobId = () => COMPANY.jobCustomIdGenerationMode === "manual";

export const sourceRequiresId = (sourceId: string): boolean => jobSourceById(sourceId)?.requiresId === true;

/** Two jobs cannot have the same ID. */
export const isJobIdDuplicate = (jobId: string, ownJobId?: string): boolean => {
  const typed = jobId.trim().toLowerCase();
  return typed !== "" && typed !== ownJobId?.toLowerCase() && JOBS.some((job) => job.id.toLowerCase() === typed);
};

/**
 * How the Branch field behaves: "editable" (default); "inherited" = locked to
 * the parent estimate's branch; "hidden" = the parent estimate has no branch.
 */
export type BranchMode = "editable" | "inherited" | "hidden";

/**
 * Whether "Next" / "Save" may go on. A recall's source is locked to the
 * recalled job's, so a missing Source ID cannot block it.
 */
export const isJobPropertiesValid = (
  value: JobProperties,
  branchMode: BranchMode = "editable",
  isSourceInherited = false,
): boolean =>
  (!showsJobId() || (value.jobId.trim() !== "" && !isJobIdDuplicate(value.jobId, value.ownJobId))) &&
  (BRANCHES.length === 0 || branchMode === "hidden" || value.branchId != null) &&
  (isSourceInherited || !sourceRequiresId(value.sourceId) || value.sourceRef.trim() !== "") &&
  value.dateReceived != null &&
  value.receivedById != null;
