import AvatarJob from "../../../components/Avatar/AvatarJob";
import { AvatarJobStatus } from "../../../components/Avatar/AvatarJob.types";
import DisplayModule from "../../../components/DisplayModule/DisplayModule";
import FormModule from "../../../components/FormModule/FormModule";
import ItemGroup from "../../../components/ItemGroup/ItemGroup";
import ListItem from "../../../components/ListItem/ListItem";
import ListItemSlotIcon from "../../../components/ListItem/ListItemSlotIcon";
import { joinWithSeparator } from "../../../utils/textSeparator";
import {
  PriorityInput,
  ReasonForCallInput,
  serviceOf,
  ServiceInput,
  TechInstructionsInput,
} from "../../shared/serviceInputs";

import { jobCaption, similarJobs } from "./newJobData";
import { ServiceDetailsModuleProps } from "./ServiceDetailsModule.types";
import styles from "./ServiceDetailsModule.module.scss";

// The "Details" module of the Service step (Figma 17204-60160). Its inputs
// are the shared job "Details" inputs (shared/serviceInputs) — the Job
// Details "Service" Dialog uses the same ones. Only this form has "Similar
// jobs": picking a service reveals it (open jobs at this location for the
// same service, 3 max + "Show N more") and Priority. The job rows would open
// the Job Details page in a new tab — out of scope, so they stay static.

export { serviceNameOf, serviceOf } from "../../shared/serviceInputs";

export default function ServiceDetailsModule({
  reason,
  onReasonChange,
  value,
  onChange,
  locationId,
  inheritedFrom,
  showErrors = false,
  showReasonError = false,
  mobile,
}: ServiceDetailsModuleProps) {
  const service = serviceOf(value.serviceId);
  const matches = inheritedFrom == null && service && locationId ? similarJobs(locationId, service.name) : [];

  return (
    <FormModule title="Details">
      <div className={styles.fields}>
        <ReasonForCallInput value={reason} onChange={onReasonChange} showErrors={showErrors || showReasonError} />

        {/* Picking a service pre-fills the priority from its default (the
            help text returns until the user adjusts it again). */}
        <ServiceInput
          value={value.serviceId}
          onPick={(row) => onChange({ ...value, serviceId: row.id, priority: row.defaultPriority, priorityAdjusted: false })}
          inheritedFrom={inheritedFrom}
          mobile={mobile}
          showErrors={showErrors}
        />

        {service && matches.length > 0 && (
          <DisplayModule
            title="Similar jobs"
            bodyPadded={false}
            content={
              <ItemGroup truncateAfter={3}>
                {matches.map((job) => (
                  // Clickable (hover/press affordance) but a no-op: the row
                  // would open the Job Details page in a new tab — out of
                  // scope (Daniel, 2026-09-08).
                  <ListItem
                    key={job.id}
                    variant="titleCaption"
                    title={joinWithSeparator(job.id, job.serviceName)}
                    caption={jobCaption(job)}
                    avatar={<AvatarJob size="xl" status={job.status as AvatarJobStatus} />}
                    slotRight={<ListItemSlotIcon icon="arrow-up-right" />}
                    isClickable
                    onClick={() => {}}
                  />
                ))}
              </ItemGroup>
            }
          />
        )}

        {service && (
          <PriorityInput
            value={value.priority}
            onChange={(priority) => onChange({ ...value, priority, priorityAdjusted: true })}
            isPrefilled={!value.priorityAdjusted}
            mobile={mobile}
          />
        )}

        <TechInstructionsInput value={value.techInstructions} onChange={(techInstructions) => onChange({ ...value, techInstructions })} />
      </div>
    </FormModule>
  );
}
