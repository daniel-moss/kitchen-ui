import { InheritedFrom } from "../../shared/inheritedFrom";

/** The job's picked service location — a db row or one created in the flow. */
export interface SelectedLocation {
  /** db Location id; absent for a location created inside the flow. */
  id?: string;
  name?: string;
  /** One-line US address ("418 Mission St, Suite 200, San Francisco, CA 94105"). */
  address: string;
  /** db Client id — drives the client-issues warning. */
  clientId?: string;
  clientName: string;
}

export interface LocationModuleProps {
  value: SelectedLocation | null;
  onChange: (value: SelectedLocation) => void;
  /**
   * The fields a change to `next` would update or clear, in the Prompt's
   * order ("Billing intention", "Job reporter", …). An empty list = the
   * change applies without the "Change location?" Prompt (the design).
   * Default: nothing is affected.
   */
  updatedBy?: (next: SelectedLocation) => string[];
  /** false → the "Choose Service location" error under the field. Default true. */
  isValid?: boolean;
  /**
   * The job is created from an estimate or from another job: the location is
   * the parent's — read-only, with a help text, and the tip sits in the
   * title's hint (Figma 24647-14292, 24662-31817). Default: a normal new job.
   */
  inheritedFrom?: InheritedFrom;
  /** Mobile presentation (drawer lists). */
  mobile: boolean;
}
