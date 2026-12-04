import type { JobOrigin } from "./TypeModule.types";
import { DraftFormValues } from "./draftSeed";
import { DialogBreakpoint } from "../../../components/Dialog/Dialog.types";

export interface NewJobFormProps {
  /** Controls the open/close animation and mounting. */
  open: boolean;
  /** Any dismissal (close ×, Cancel, scrim) — the caller flips `open`. */
  onClose: () => void;
  /**
   * The final "Create" ran: the module closed the form and showed the "Job
   * created" toast. The caller decides the follow-up.
   */
  onCreated?: (result: NewJobResult) => void;
  /**
   * "Save as draft" ran: the module closed the form and showed the "Job
   * saved as draft" toast.
   */
  onSavedAsDraft?: (result: NewJobResult) => void;
  /**
   * "Resume draft" (Job Details, Figma 30866-57849): the form opens with the
   * draft's saved values, on the Service step — where "Save as draft" saved
   * it. Unset (default) = a new, empty job.
   */
  draft?: DraftFormValues | null;
  /** The draft toast's "Edit" action — the caller reopens the form. */
  onEditDraft?: () => void;
  /** "auto" (default) follows the viewport; desktop/mobile force one. */
  breakpoint?: DialogBreakpoint;
  /**
   * TEMPORARY (Daniel, 2026-12-04): the first release keeps production's job
   * walk, so Type gets 3 options — Service · Job walk · Recall. Only the
   * "Job walk" stories turn it on; the Demo never does. Remove with job walk.
   */
  withJobWalk?: boolean;
  /** The estimate or job this job is created out of — sets and locks Type. */
  origin?: JobOrigin;
}

/**
 * What the form saved — the values the demo store can keep today (the job's
 * status, its visit, duration, assignees and priority).
 */
export interface NewJobResult {
  /** "Schedule now" → upcoming; "Schedule later" → unscheduled; a draft stays a draft. */
  status: "draft" | "upcoming" | "unscheduled";
  /** ISO, or null with no visit. */
  scheduledFor: string | null;
  durationMinutes: number | null;
  assigneeIds: number[];
  priority: 1 | 2 | 3 | 4 | null;
}
