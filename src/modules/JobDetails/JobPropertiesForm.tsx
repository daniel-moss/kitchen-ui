import { useEffect, useState } from "react";

import Button from "../../components/Button/Button";
import Dialog from "../../components/Dialog/Dialog";
import PopoverFooter from "../../components/Popover/PopoverFooter";
import { toast } from "../../components/Toast/Toaster";
import { historyOf, jobById } from "../../data/db";
import { isJobPropertiesValid, JobProperties, sourceRequiresId } from "../shared/jobProperties";
import JobPropertiesFields from "../shared/JobPropertiesFields";
import { Job } from "../shared/jobRow";
import { DIRECT_SOURCE_ID, jobSourceById } from "../shared/jobSources";

/**
 * The module's values for ONE job, from the job itself.
 *
 * BRANCH is the company office handling the job — the job's own field, picked
 * when the job is created. It is NOT derived from the client or the location
 * (Daniel, 2026-09-28).
 *
 * RECEIVED BY is the dispatcher out of the job's own history, so the module
 * names the same person the activity log credits with creating the job.
 */
export const defaultJobProperties = (job: Job): JobProperties => {
  const dbJob = jobById(job.id);
  const created = dbJob == null ? undefined : historyOf(dbJob).transitions[0];
  return {
    jobId: job.id,
    ownJobId: job.id,
    branchId: job.branchId,
    sourceId: jobSourceById(job.sourceId)?.id ?? DIRECT_SOURCE_ID,
    sourceRef: job.sourceRef ?? "",
    dateReceived: new Date(job.receivedAt),
    receivedById: created?.byUserId ?? 3,
  };
};

interface JobPropertiesFormProps {
  open: boolean;
  onClose: () => void;
  initial: JobProperties;
  /** Commits the edited values — the Job properties module re-renders from them. */
  onSave: (next: JobProperties) => void;
  /** A Finalized job: only the Job ID changes, the rest reads as ValueDisplays (Figma 31466-7810). */
  finalized?: boolean;
  mobile?: boolean;
}

/**
 * The "Job properties" edit form (Figma 21136-58187): a Dialog around the
 * fields it shares with the New job form. Created at / Created by / Last
 * modified are system values: they show in the module but are not editable.
 */
export default function JobPropertiesForm({ open, onClose, initial, onSave, finalized = false, mobile = false }: JobPropertiesFormProps) {
  const [value, setValue] = useState(initial);
  const [showErrors, setShowErrors] = useState(false);

  // A fresh open resets the draft to the saved values.
  useEffect(() => {
    if (!open) return;
    setValue(initial);
    setShowErrors(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const dirty =
    value.jobId !== initial.jobId ||
    value.branchId !== initial.branchId ||
    value.sourceId !== initial.sourceId ||
    value.sourceRef !== initial.sourceRef ||
    value.dateReceived?.getTime() !== initial.dateReceived?.getTime() ||
    value.receivedById !== initial.receivedById;

  const save = () => {
    if (!isJobPropertiesValid(value)) {
      setShowErrors(true);
      return;
    }
    onSave({
      ...value,
      jobId: value.jobId.trim(),
      // A source that needs no ID drops the value with the field.
      sourceRef: sourceRequiresId(value.sourceId) ? value.sourceRef.trim() : "",
    });
    toast({ type: "success", title: '"Job properties" module updated' });
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Job properties"
      breakpoint={mobile ? "mobile" : "desktop"}
      confirmOnDismiss={dirty}
      footer={
        <PopoverFooter
          leadingButton={
            <Button size="lg" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
          }
        >
          <Button size="lg" variant="solid" onClick={save}>
            Save
          </Button>
        </PopoverFooter>
      }
    >
      <JobPropertiesFields value={value} onChange={setValue} showErrors={showErrors} jobIdOnly={finalized} mobile={mobile} />
    </Dialog>
  );
}
