import AvatarJob from "../../../components/Avatar/AvatarJob";
import { AvatarJobStatus } from "../../../components/Avatar/AvatarJob.types";
import Button from "../../../components/Button/Button";
import DisplayModule from "../../../components/DisplayModule/DisplayModule";
import FormModule from "../../../components/FormModule/FormModule";
import ItemGroup from "../../../components/ItemGroup/ItemGroup";
import ListItem from "../../../components/ListItem/ListItem";
import ListItemSlotIcon from "../../../components/ListItem/ListItemSlotIcon";
import { Job } from "../../../data/db/types";
import { joinWithSeparator } from "../../../utils/textSeparator";

import { jobCaption } from "./newJobData";
import TypeInput, { recallCandidates } from "./TypeInput";
import { TypeModuleProps } from "./TypeModule.types";
import styles from "./TypeModule.module.scss";

// The "Type" module of the "New Job" form (Figma 24087-26056). The radios
// come first, then "Recall to" (Recall only), then Possible recalls:
// finalized jobs
// at the location from the last 90 days that match the picked service and/or
// equipment — "Set as recall" flips the type, fills "Recall to" and merges
// the job's equipment into the picks. The same candidates feed the "Recall
// to" list when Recall is picked by hand. Rows would open the Job Details
// page — clickable no-ops here, like Similar jobs.

export default function TypeModule({
  value,
  onChange,
  onAddEquipment,
  onPrefillContacts,
  locationId,
  serviceName,
  equipmentIds,
  mobile,
  showErrors = false,
  withJobWalk = false,
  origin,
}: TypeModuleProps) {
  // The job walk version adds one more rule: no "Job walk" jobs (24573-30183).
  // The db has no job walk jobs, so there is nothing to leave out yet.
  const candidates = locationId ? recallCandidates(locationId, value.recallJobId) : [];
  const possible = candidates.filter(
    (job) =>
      (serviceName != null && job.serviceName === serviceName) ||
      job.equipmentIds.some((id) => equipmentIds.includes(id)),
  );
  // "Set as recall" (and picking in the list): flips the type, fills the
  // job, merges its equipment and pre-fills the empty contact fields.
  // Selecting another job simply replaces the previous pick.
  const setAsRecall = (job: Job) => {
    onChange({ type: "recall", recallJobId: job.id });
    onAddEquipment(job.equipmentIds);
    onPrefillContacts?.(job);
  };

  const jobRow = (job: Job, slotRight: React.ReactNode) => (
    <ListItem
      key={job.id}
      variant="titleCaption"
      title={joinWithSeparator(job.id, job.serviceName)}
      caption={jobCaption(job)}
      avatar={<AvatarJob size="xl" status={job.status as AvatarJobStatus} />}
      isClickable
      onClick={() => {}}
      slotRight={slotRight}
    />
  );

  return (
    <FormModule title="Type">
      <div className={styles.stack}>
        <TypeInput
          value={value}
          onChange={onChange}
          onPickJob={(job) => {
            onAddEquipment(job.equipmentIds);
            onPrefillContacts?.(job);
          }}
          candidates={candidates}
          mobile={mobile}
          showErrors={showErrors}
          withJobWalk={withJobWalk}
          origin={origin}
          hidesOriginCard
        />

        {/* "Possible recalls" sits UNDER the type input — only shown when
              there are matching jobs. */}
        {/* Hidden while "Job walk" is picked — a job walk is never a recall
              (Figma annotation 24573-30201, 2026-12-04). */}
        {possible.length > 0 && value.type !== "jobWalk" && origin == null && (
          <DisplayModule
            title="Possible recalls"
            caption="Match the selected service and/or the equipment"
            bodyPadded={false}
            content={
              <ItemGroup truncateAfter={3}>
                {possible.map((job) =>
                  jobRow(
                    job,
                    <>
                      {/* Figma 24084-21251 (Daniel's fix, 2026-12-04): a lg
                            subtle text button — "Set as recall" on desktop, "Set"
                            on mobile. Once picked, the SAME label turns lg ghost
                            with a success circle-check and is read-only. Picking
                            another job or "New" resets it. */}
                      {value.recallJobId === job.id ? (
                        <Button
                          size="lg"
                          variant="ghost"
                          leftIcon="circle-check"
                          leftIconPack="solid"
                          className={styles.selectedButton}
                        >
                          {mobile ? "Set" : "Set as recall"}
                        </Button>
                      ) : (
                        <Button size="lg" variant="subtle" onClick={() => setAsRecall(job)}>
                          {mobile ? "Set" : "Set as recall"}
                        </Button>
                      )}
                      <ListItemSlotIcon icon="arrow-up-right" />
                    </>,
                  ),
                )}
              </ItemGroup>
            }
          />
        )}
      </div>
    </FormModule>
  );
}
