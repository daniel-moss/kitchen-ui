import type { JobOrigin } from "./TypeModule.types";
import { DraftFormValues } from "./draftSeed";
import { JobContact } from "../../../data/db/types";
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
  /**
   * The draft toast's "Show" action (Figma 23826-21294: "Opens the job
   * details page") — the caller opens the saved draft's page.
   */
  onShowDraft?: () => void;
  /** "auto" (default) follows the viewport; desktop/mobile force one. */
  breakpoint?: DialogBreakpoint;
  /**
   * TEMPORARY (Daniel, 2026-12-04): the first release keeps production's job
   * walk, so Type gets 3 options — Service · Job walk · Recall. Only the
   * "Job walk" stories turn it on; the Demo never does. Remove with job walk.
   */
  withJobWalk?: boolean;
  /**
   * The estimate or job this job is created out of: fills the form with its
   * values and locks Type, the location and the service. An estimate also
   * locks the branch (Figma page 24587-37913), a recalled job the source
   * (24213-35852).
   */
  origin?: JobOrigin;
  /**
   * The user may only save a draft (Jobs Create below Full — production
   * creates a non-draft job only with Full). The form stops at the Service
   * step and its primary action is "Save as draft"; there is no Schedule step,
   * because a draft is never scheduled. Default false.
   */
  isDraftOnly?: boolean;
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
  /**
   * Everything else the form collected, in the database's shape — so the
   * caller can store a NEW job (the demo app adds a new draft to its jobs).
   */
  details: NewJobDetails;
}

/** The form's values as database job fields (`src/data/db` `Job`). */
export interface NewJobDetails {
  locationId: string | null;
  serviceId?: string;
  serviceName?: string;
  /** Unset when no Type was picked (a draft may skip it), and for "Job walk". */
  type?: "new" | "recall";
  recallToId?: string;
  labelIds: string[];
  equipmentIds: string[];
  isEquipmentRequired: boolean;
  branchId: string;
  sourceId: string;
  sourceRef?: string;
  /** ISO local wall time (no "Z"), like every db date. */
  receivedAt: string;
  reporter?: JobContact;
  pointOfContact?: JobContact;
  reasonForCall: string;
  techInstructions: string;
}
