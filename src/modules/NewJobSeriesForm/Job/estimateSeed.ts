import { ESTIMATE_LABELS, estimateReasonForCall, JOB_LABELS } from "../../../data/db";
import { Estimate } from "../../../data/db/types";
import { defaultBillingOf } from "../../shared/billing";
import { serviceOf } from "../../shared/serviceInputs";

import { DraftFormValues, selectedLocationOf } from "./draftSeed";
import { CURRENT_USER } from "./newJobData";

// The values a job created FROM AN ESTIMATE opens with (Figma page "Estimate",
// 24587-37913; rules agreed with Daniel, 2026-12-10).
//
// - From the estimate: the location and the branch (both locked), the labels
//   jobs also have, the reason for call, the service and the equipment.
// - From the service: the priority and the est. duration.
// - As in any new job: Direct source, today, the current user, no contacts, no
//   assignees. The billing intention is the location's default, because the
//   demo estimate does not store its own.

/** Estimate labels and job labels are two lists, so they match by NAME. */
const sharedLabelsOf = (estimate: Estimate): string[] =>
  ESTIMATE_LABELS.filter((label) => estimate.labelIds.includes(label.id))
    .map((label) => label.name)
    .filter((name) => JOB_LABELS.some((label) => label.name === name));

export function estimateFormValues(estimate: Estimate): DraftFormValues {
  const location = selectedLocationOf(estimate.locationId);
  const service = serviceOf(estimate.serviceId ?? null);
  const duration = service?.defaultDurationMinutes ?? null;
  return {
    location,
    billing: defaultBillingOf(estimate.locationId, location?.clientId),
    jobProps: {
      jobId: "",
      branchId: estimate.branchId ?? null,
      sourceId: "direct",
      sourceRef: "",
      dateReceived: new Date(),
      receivedById: CURRENT_USER.id,
    },
    labels: sharedLabelsOf(estimate),
    equipmentIds: estimate.equipmentIds ?? [],
    isEquipmentRequired: false,
    jobType: { type: "new", recallJobId: null },
    contacts: { reporter: null, siteSupervisor: null },
    reasonForCall: estimateReasonForCall(estimate),
    serviceDetails: {
      serviceId: service?.id ?? null,
      priority: service?.defaultPriority ?? null,
      priorityAdjusted: false,
      techInstructions: "",
    },
    schedule: { mode: "now", date: null, time: null, durationMinutes: duration, durationInherited: duration != null },
    assignees: [],
  };
}
