import { createContext, useContext } from "react";

// TEMPORARY — the job walk version of Job Details (Daniel, 2026-12-04). Only
// the "Job Details/Job Walk" stories provide this context; the Demo app and
// every other story render the page without it, so nothing changes there.
// Delete this file with the job walk stories.

export interface JobWalkSettings {
  /**
   * The job's starting Type — the db has no job walk jobs, so a story can
   * open a parent-free job as "jobWalk". Omit to keep the db's type.
   */
  initialType?: "new" | "jobWalk";
}

export const JobWalkContext = createContext<JobWalkSettings | null>(null);

/** The job walk settings, or null outside the job walk stories. */
export const useJobWalk = () => useContext(JobWalkContext);

/**
 * A Type value's label. The job walk version calls the "new" value "Service"
 * (Figma 30898-52391); "" is the draft's missing Type.
 */
export const jobTypeLabel = (type: string, withJobWalk: boolean): string =>
  type === "recall" ? "Recall" : type === "jobWalk" ? "Job walk" : type === "new" ? (withJobWalk ? "Service" : "New") : "";

/** A Type value's icon — the same glyphs as the Type radios. */
export const jobTypeIcon = (type: string, withJobWalk: boolean): string =>
  type === "recall" ? "clock-rotate-left" : type === "jobWalk" ? "person-walking" : withJobWalk ? "screwdriver-wrench" : "sparkle";
