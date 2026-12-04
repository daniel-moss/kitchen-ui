import { useEffect, useMemo, useState } from "react";

import AlertBanner from "../../components/AlertBanner/AlertBanner";
import Button from "../../components/Button/Button";
import Dialog from "../../components/Dialog/Dialog";
import { IconPack } from "../../components/Icon/Icon.types";
import PopoverFooter from "../../components/Popover/PopoverFooter";
import { toast } from "../../components/Toast/Toaster";
import { jobById, parentEstimateOf, reasonForCall, techInstructions } from "../../data/db";
import TypeInput, { recallCandidates } from "../NewJobSeriesForm/Job/TypeInput";
import { JobOrigin, JobType } from "../NewJobSeriesForm/Job/TypeModule.types";
import { PRIORITY_OPTIONS, priorityOf } from "../shared/priority";
import {
  Priority as JobPriority,
  PriorityInput,
  ReasonForCallInput,
  serviceByName,
  ServiceInput,
  TechInstructionsInput,
} from "../shared/serviceInputs";
import { useCurrentJobId } from "./currentJob";
import { JOB_REASON_FOR_CALL, JOB_SERVICE, JOB_TECH_INSTRUCTIONS } from "./jobData";

import styles from "./ServiceForm.module.scss";

// ---- field data ---------------------------------------------------------------

// Priorities — from the shared Priority list (Select-Lists Figma 13012-3474):
// No priority, Low, Medium, High, Urgent. Urgent is the only tinted icon.
// Kept by LABEL in ServiceValues — the value the Service module and the
// activity log read.
interface PriorityMeta {
  value: string;
  icon: string;
  pack: IconPack;
  color?: string;
}
export const PRIORITIES: PriorityMeta[] = PRIORITY_OPTIONS.map((option) => {
  const def = priorityOf(option);
  return { value: def.label, icon: def.icon, pack: def.pack, color: def.isUrgent ? "var(--orange-9)" : undefined };
});

/** A priority LABEL (ServiceValues) → the shared list's priority. */
const priorityFromLabel = (label: string): JobPriority | null =>
  PRIORITY_OPTIONS.find((option) => priorityOf(option).label === label) ?? null;

// ---- the "Service" edit form ------------------------------------------------

/** The Service module's values — owned by ServicePanel, edited here. */
export interface ServiceValues {
  reason: string;
  type: string; // "new" | "recall" | "jobWalk" (job walk stories only) | "" (draft)
  recallTo: string | null;
  service: string;
  priority: string;
  tech: string;
}

// Type defaults to "new" (2026-07-28): a recall job has a PARENT, which locks
// the Location module's edit — the default job stays parent-free so the
// change-location flow is demoable; picking a recall in the Service form
// hides the pencil live.
/**
 * The Service module's starting values for one job — all of them from the
 * DATABASE since 2026-09-26. The reason for call and the tech instructions
 * come from `db/jobNarrative`, which keys them by SERVICE: a workspace has a
 * few dozen kinds of work and hundreds of jobs, so the same kind of call reads
 * the same way.
 */
export const defaultServiceValues = (job?: {
  id: string;
  serviceName?: string;
  type: "new" | "recall" | null;
  priority: 1 | 2 | 3 | 4 | null;
  status?: string;
}): ServiceValues => {
  const dbJob = job == null ? null : jobById(job.id);
  return {
    reason: dbJob == null ? JOB_REASON_FOR_CALL : reasonForCall(dbJob),
    // A draft may have no Type ("" → "No Type", Figma 21758-59706).
    type: job == null ? "new" : (job.type ?? ""),
    // From the database: every recall row names the job it recalls to
    // (Daniel, 2026-10-04 — they used to come up empty, so a job could read
    // "Recall" with nothing to recall to).
    recallTo: dbJob?.recallToId ?? null,
    // A draft may have no service ("" → the "No Service" empty state).
    service: job == null ? JOB_SERVICE : (job.serviceName ?? ""),
    // Unset is "No priority", as the lists say — it used to read "Medium".
    // On a DRAFT nothing was picked yet: the empty state "No Priority"
    // (Figma 21758-59706). On a job, unset is the value "No priority", as
    // the lists say — it used to read "Medium".
    priority:
      job == null ? "Medium" : job.priority != null ? PRIORITY_NAME[job.priority] : job.status === "draft" ? "" : "No priority",
    tech: dbJob == null ? JOB_TECH_INSTRUCTIONS : techInstructions(dbJob),
  };
};

const PRIORITY_NAME: Record<1 | 2 | 3 | 4, string> = { 1: "Urgent", 2: "High", 3: "Medium", 4: "Low" };

interface ServiceFormProps {
  open: boolean;
  onClose: () => void;
  initial: ServiceValues;
  /** Commits the edited values — the Service module re-renders from them. */
  onSave: (next: ServiceValues) => void;
  mobile?: boolean;
  /**
   * TEMPORARY job walk version (Figma 30898-52391, 2026-12-04): an info banner
   * on top, then the New job form's Type input (Service · Job walk · Recall),
   * then the other fields. Default false = today's form.
   */
  withJobWalk?: boolean;
  /** Products tracked in inventory are on the job → the Type warning (job walk only). */
  hasInventoryProducts?: boolean;
  /**
   * Job walk version: the job's child (an estimate or invoice, drafts
   * included, or a recall) — Type is locked while one exists (production's
   * "Edit Job Details" form; Figma 30901-56160).
   */
  typeLockChild?: { kind: "estimate" | "invoice" | "recall"; id?: string };
}

// Figma 30898-52016 (exact copy).
const JOB_WALK_BANNER = '"Job walk" and "Service" will be merged into one "New" type soon';
// Figma 30901-56160 (exact copy).
const INVENTORY_TYPE_WARNING =
  "Products tracked in inventory are used on this job. Changing this job's type will cause inventory parts' quantity on hand to adjust by the quantities on this job.";

// "Service" edit form — plain fields (no FormModule). Its inputs are the New
// job form's (Daniel, 2026-12-04: "Job Details should inherit all these
// inputs") — the shared job "Details" inputs (shared/serviceInputs) and
// TypeInput:
// - original (Figma 21745-41443): Reason for call, Type (New · Recall, "Recall
//   to" below), Service, Priority, Tech instructions.
// - job walk (Figma 30898-52391): the info banner, then Type FIRST with its own
//   options (Service · Job walk · Recall), then the rest.
// Type follows production's allowJobTypeEdit in both: a job with a parent
// (an estimate, or a saved recall) or a child keeps its type.
// Priority shows once a Service is picked; picking one pre-fills its default
// with a help text that hides once the user changes the priority.
export default function ServiceForm({
  open,
  onClose,
  initial,
  onSave,
  mobile = false,
  withJobWalk = false,
  hasInventoryProducts = false,
  typeLockChild,
}: ServiceFormProps) {
  const jobId = useCurrentJobId();
  const [reason, setReason] = useState(initial.reason);
  const [type, setType] = useState(initial.type);
  const [recallTo, setRecallTo] = useState<string | null>(initial.recallTo);
  const [service, setService] = useState(initial.service);
  const [priority, setPriority] = useState(initial.priority);
  // True only after a service is picked in THIS edit and until the priority
  // is changed — a saved priority is not "pre-filled".
  const [priorityPrefilled, setPriorityPrefilled] = useState(false);
  const [tech, setTech] = useState(initial.tech);
  const [showErrors, setShowErrors] = useState(false);
  // The job walk banner stays dismissed while the page is open.
  const [bannerDismissed, setBannerDismissed] = useState(false);

  // A job with a PARENT keeps its type (production's allowJobTypeEdit) —
  // created out of an estimate, or a saved recall.
  const origin: JobOrigin | undefined = useMemo(() => {
    const estimate = parentEstimateOf(jobId);
    if (estimate != null) return { kind: "estimate", estimateId: estimate.id };
    if (initial.type === "recall" && initial.recallTo != null) return { kind: "recall", jobId: initial.recallTo };
    return undefined;
  }, [jobId, initial.type, initial.recallTo]);
  const typeCandidates = useMemo(() => {
    const locationId = jobById(jobId)?.locationId;
    return locationId == null ? [] : recallCandidates(locationId, recallTo, jobId);
  }, [jobId, recallTo]);

  // A fresh open resets the draft to the saved values.
  useEffect(() => {
    if (!open) return;
    setReason(initial.reason);
    setType(initial.type);
    setRecallTo(initial.recallTo);
    setService(initial.service);
    setPriority(initial.priority);
    setPriorityPrefilled(false);
    setTech(initial.tech);
    setShowErrors(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Dirty = any value differs from the saved ones → the Dialog warns before
  // discarding (close X / scrim).
  const dirty =
    reason !== initial.reason ||
    type !== initial.type ||
    recallTo !== initial.recallTo ||
    service !== initial.service ||
    priority !== initial.priority ||
    tech !== initial.tech;

  const save = () => {
    if (reason.trim() === "" || type === "" || (type === "recall" && recallTo == null) || service === "") {
      setShowErrors(true);
      return;
    }
    onSave({ reason: reason.trim(), type, recallTo: type === "recall" ? recallTo : null, service, priority, tech });
    toast({ type: "success", title: '"Service" module updated' });
    onClose();
  };

  const typeInput = (
    <div className={styles.type}>
      <TypeInput
        label="Type"
        value={{ type: type === "" ? null : (type as JobType), recallJobId: recallTo }}
        onChange={(next) => {
          setType(next.type ?? "");
          setRecallTo(next.recallJobId);
        }}
        candidates={typeCandidates}
        mobile={mobile}
        showErrors={showErrors}
        withJobWalk={withJobWalk}
        origin={origin}
        child={typeLockChild}
        // Figma 30901-56160: only while the type can change, and only in the
        // job walk version — a Job walk takes no stock, so only switching to
        // or from it moves inventory. New ↔ Recall does not (Daniel, 2026-12-04).
        warning={
          withJobWalk && hasInventoryProducts && origin == null && typeLockChild == null ? INVENTORY_TYPE_WARNING : undefined
        }
      />
    </div>
  );

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Service"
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
      <div className={styles.form}>
        {withJobWalk && !bannerDismissed && (
          <AlertBanner type="card" orientation="vertical" status="info" onDismiss={() => setBannerDismissed(true)}>
            {JOB_WALK_BANNER}
          </AlertBanner>
        )}

        {withJobWalk && typeInput}

        <ReasonForCallInput value={reason} onChange={setReason} showErrors={showErrors} />

        {!withJobWalk && typeInput}

        <ServiceInput
          value={serviceByName(service)?.id ?? null}
          onPick={(row) => {
            setService(row.name);
            setPriority(priorityOf(row.defaultPriority).label);
            setPriorityPrefilled(true);
          }}
          mobile={mobile}
          showErrors={showErrors}
        />

        {service !== "" && (
          <PriorityInput
            value={priorityFromLabel(priority)}
            onChange={(next) => {
              setPriority(priorityOf(next).label);
              setPriorityPrefilled(false);
            }}
            isPrefilled={priorityPrefilled}
            mobile={mobile}
          />
        )}

        <TechInstructionsInput value={tech} onChange={setTech} />
      </div>
    </Dialog>
  );
}
