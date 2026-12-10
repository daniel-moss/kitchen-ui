import { Job } from "../../../data/db/types";
import { serviceOf } from "../../shared/serviceInputs";

import { DraftFormValues, draftFormValues } from "./draftSeed";
import { CURRENT_USER } from "./newJobData";

// The values a RECALL opens with when it is created from a job (Figma page
// "Job (Recall)", 24213-35852; rules agreed with Daniel, 2026-12-10).
//
// - From the recalled job: the location, the service and the source with its
//   ID (all locked); the branch, the labels, the reason for call, the tech
//   instructions, the equipment, "Make equipment required", the contacts and
//   the assignees (all editable). Techs who left the company must not come
//   along — every demo user still works there, so nothing is filtered.
// - From the service: the priority and the est. duration.
// - As in any new job: today, the current user, "Schedule now" with no date.
//   Forms and files start empty.
export function recallFormValues(job: Job): DraftFormValues {
  const service = serviceOf(job.serviceId ?? null);
  const duration = service?.defaultDurationMinutes ?? null;
  const values = draftFormValues(job);
  return {
    ...values,
    jobProps: {
      jobId: "",
      branchId: job.branchId,
      sourceId: job.sourceId,
      sourceRef: job.sourceRef ?? "",
      dateReceived: new Date(),
      receivedById: CURRENT_USER.id,
    },
    jobType: { type: "recall", recallJobId: job.id },
    serviceDetails: {
      ...values.serviceDetails,
      priority: service?.defaultPriority ?? null,
      priorityAdjusted: false,
    },
    schedule: { mode: "now", date: null, time: null, durationMinutes: duration, durationInherited: duration != null },
  };
}
