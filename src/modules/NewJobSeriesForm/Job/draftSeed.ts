import { clientById, historyOf, JOB_LABELS, locationById, reasonForCall, techInstructions } from "../../../data/db";
import { Job, JobContact } from "../../../data/db/types";

import { BillingSelection } from "./BillingIntentionModule.types";
import { JobContactsSelection, SelectedContact } from "./JobContactsModule.types";
import { JobProperties } from "./JobPropertiesModule.types";
import { SelectedLocation } from "./LocationModule.types";
import { ScheduleSelection } from "./ScheduleDetailsModule.types";
import { ServiceDetails } from "./ServiceDetailsModule.types";
import { JobTypeSelection } from "./TypeModule.types";
import { locationAddress } from "./newJobData";

// "Resume draft" (Job Details, Figma 30866-57849: "Opens the New job form with
// saved values") — a DRAFT job turned back into the form's values.
//
// The draft was saved from the Service step ("Save as draft" lives there
// only), so every Details and Service value is there to restore. The Schedule
// step keeps whatever the draft carries (usually nothing yet).

/** Everything the form restores from a draft. */
export interface DraftFormValues {
  location: SelectedLocation | null;
  billing: BillingSelection;
  jobProps: JobProperties;
  labels: string[];
  equipmentIds: string[];
  isEquipmentRequired: boolean;
  jobType: JobTypeSelection;
  contacts: JobContactsSelection;
  reasonForCall: string;
  serviceDetails: ServiceDetails;
  schedule: ScheduleSelection;
  assignees: number[];
}

/** "9:00 AM" — the Schedule step's time label, from an ISO date-time. */
const timeLabel = (date: Date): string => {
  const h24 = date.getHours();
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(date.getMinutes()).padStart(2, "0")} ${h24 < 12 ? "AM" : "PM"}`;
};

/** The db job's denormalized contact → the form's contact row. */
const contactOf = (contact: JobContact | undefined): SelectedContact | null =>
  contact == null || (contact.name == null && contact.phone == null && contact.email == null)
    ? null
    : { name: contact.name, phone: contact.phone, email: contact.email };

/**
 * A draft's form values. `draft` is the database job; the store's copy of the
 * job (`current`) wins for the fields the demo can change in a session
 * (priority, the visit, the duration, the assignees).
 */
export function draftFormValues(
  draft: Job,
  current?: Partial<Pick<Job, "priority" | "durationMinutes" | "assigneeIds">> & { scheduledFor?: string | null },
): DraftFormValues {
  const dbLocation = locationById(draft.locationId);
  const client = dbLocation == null ? undefined : clientById(dbLocation.clientId);
  const location: SelectedLocation | null =
    dbLocation == null
      ? null
      : {
          id: dbLocation.id,
          name: dbLocation.name,
          address: locationAddress(dbLocation),
          clientId: client?.id,
          clientName: client?.name ?? "",
        };
  // The same default the form applies when a location is picked: the
  // location's own intention, then its client's, then "Bill to this location".
  const intention = dbLocation?.defaultBillingIntention ?? client?.defaultBillingIntention ?? "location";

  const priority = current?.priority !== undefined ? current.priority : draft.priority;
  const scheduledFor = current?.scheduledFor !== undefined ? current.scheduledFor : draft.scheduledFor;
  const durationMinutes = current?.durationMinutes !== undefined ? current.durationMinutes : draft.durationMinutes;
  const visit = scheduledFor == null ? null : new Date(scheduledFor);

  return {
    location,
    billing: {
      intention,
      billingClientId: intention === "differentClient" ? (dbLocation?.defaultBillingClientId ?? null) : null,
    },
    jobProps: {
      jobId: draft.id,
      ownJobId: draft.id,
      branchId: draft.branchId,
      sourceId: draft.sourceId,
      sourceRef: draft.sourceRef ?? "",
      dateReceived: new Date(draft.receivedAt),
      // The person who took the call — the same one Job Details names.
      receivedById: historyOf(draft).transitions[0]?.byUserId ?? null,
    },
    labels: draft.labelIds.map((id) => JOB_LABELS.find((row) => row.id === id)?.name).filter((name): name is string => name != null),
    equipmentIds: draft.equipmentIds,
    isEquipmentRequired: draft.isEquipmentRequired ?? false,
    jobType: { type: draft.type ?? null, recallJobId: draft.recallToId ?? null },
    contacts: { reporter: contactOf(draft.reporter), siteSupervisor: contactOf(draft.pointOfContact) },
    reasonForCall: reasonForCall(draft),
    serviceDetails: {
      serviceId: draft.serviceId ?? null,
      priority: priority ?? null,
      // A saved priority is the user's choice, not the service's pre-fill.
      priorityAdjusted: true,
      techInstructions: techInstructions(draft),
    },
    schedule: {
      mode: "now",
      date: visit,
      time: visit == null ? null : timeLabel(visit),
      durationMinutes: durationMinutes ?? null,
      durationInherited: false,
    },
    assignees: current?.assigneeIds ?? draft.assigneeIds,
  };
}
