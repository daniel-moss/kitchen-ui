import { MouseEvent } from "react";

import AvatarJob from "../../../components/Avatar/AvatarJob";
import { AvatarJobStatus } from "../../../components/Avatar/AvatarJob.types";
import Card from "../../../components/Card/Card";
import EmptyState from "../../../components/EmptyState/EmptyState";
import SelectField from "../../../components/Fields/SelectField/SelectField";
import Input from "../../../components/Input/Input";
import ListItem from "../../../components/ListItem/ListItem";
import ListItemSlotIcon from "../../../components/ListItem/ListItemSlotIcon";
import RadioGroup from "../../../components/Radio/RadioGroup";
import RadioItem from "../../../components/Radio/RadioItem";
import SelectListItem from "../../../components/SelectList/SelectListItem";
import SelectListItemGroup from "../../../components/SelectList/SelectListItemGroup";
import { JOBS, jobsOf, recallOf, TODAY } from "../../../data/db";
import { Job } from "../../../data/db/types";
import { joinWithSeparator } from "../../../utils/textSeparator";
import { SelectPopoverList, useSelectPopover } from "../../shared/selectPopover";

import { jobCaption } from "./newJobData";
import { JobOrigin, JobType, JobTypeSelection } from "./TypeModule.types";
import styles from "./TypeModule.module.scss";

// The "Type" INPUT — the radios, then "Recall to" (Recall only) and its list.
// Taken out of TypeModule (2026-12-04) so the Job Details "Service" edit form
// (job walk version, Figma 30898-52391) uses the SAME input: "The input is
// inherited from the 'New job' form" (Daniel). TypeModule wraps it in the
// FormModule and adds "Possible recalls".

const RECALL_WINDOW_DAYS = 90;

/**
 * The "Jobs List" rules (Figma annotation on 23831-18163, 2026-12-04): jobs at
 * the same location, Finalized in the last 90 days, sorted by the status-change
 * date (latest first), and never a job that already has a recall — a job has
 * only one. The picked job stays listed so it can show as selected.
 * `excludeId` leaves out the job being edited (Job Details).
 */
export const recallCandidates = (locationId: string, pickedId: string | null, excludeId?: string): Job[] => {
  const cutoff = TODAY.getTime() - RECALL_WINDOW_DAYS * 24 * 60 * 60 * 1000;
  return jobsOf(locationId)
    .filter((job) => job.id !== excludeId)
    .filter((job) => job.status === "finalized")
    .filter((job) => job.statusChangedAt != null && new Date(job.statusChangedAt).getTime() >= cutoff)
    .filter((job) => job.id === pickedId || recallOf(job.id) == null)
    .sort((a, b) => (b.statusChangedAt ?? "").localeCompare(a.statusChangedAt ?? ""));
};

/**
 * The help text that names the job's PARENT — the estimate it was created out
 * of, or the job it recalls to (New job 24573-32219, Job Details 30924-56682,
 * 2026-12-04).
 */
export const originHelpText = (origin?: JobOrigin): string | undefined =>
  origin?.kind === "estimate"
    ? `The job has the parent estimate ${origin.estimateId}`
    : origin?.kind === "recall"
      ? `The job has the parent job ${origin.jobId}`
      : undefined;

export interface TypeInputProps {
  value: JobTypeSelection;
  onChange: (value: JobTypeSelection) => void;
  /** A job picked in the "Recall to" list — the caller may add more (equipment, contacts). */
  onPickJob?: (job: Job) => void;
  /** The "Recall to" list's jobs (see `recallCandidates`). */
  candidates: Job[];
  mobile: boolean;
  /** Errors: "Choose Type", and "Choose Recall to" when Recall has no job. */
  showErrors?: boolean;
  /** TEMPORARY job walk version: Service · Job walk · Recall. */
  withJobWalk?: boolean;
  /** The parent the job was created out of — picks + locks the type. */
  origin?: JobOrigin;
  /**
   * The New job form: a recall's job has its card on the Details step, so here
   * only the help text names it (Figma 24662-31917). Job Details keeps the
   * read-only "Recall to" card. Default false.
   */
  hidesOriginCard?: boolean;
  /**
   * A warning help text under the label (Job Details: products tracked in
   * inventory, Figma 30901-56160). Only shown while the type can change — a
   * job with a parent shows the parent's help text instead.
   */
  warning?: string;
  /**
   * Job Details only: the job already has a child — an estimate or an invoice,
   * drafts included (production's JobDetailsUpdateForm). The type is LOCKED
   * to its current value and a help text names the child (Figma 30901-56160).
   * A parent's help text wins; a child with no `id` locks without a text.
   * A child RECALL (another job recalls to this one) locks too — production's
   * logic, kept on purpose (Daniel, 2026-12-04) — and reads "child job".
   */
  child?: { kind: "estimate" | "invoice" | "recall"; id?: string };
  /** The input's label — Job Details shows "Type"; the New job form has the FormModule title instead. */
  label?: string;
}

export default function TypeInput({
  value,
  onChange,
  onPickJob,
  candidates,
  mobile,
  showErrors = false,
  withJobWalk = false,
  origin,
  hidesOriginCard = false,
  warning,
  label,
  child,
}: TypeInputProps) {
  const recallPop = useSelectPopover(mobile);
  // Created out of an estimate or a job: that type is fixed.
  // A child locks the type it has now.
  const lockedTo: JobType | null =
    origin?.kind === "estimate"
      ? "new"
      : origin?.kind === "recall"
        ? "recall"
        : child != null
          ? (value.type ?? null)
          : null;
  const isLocked = (option: JobType) => lockedTo != null && option !== lockedTo;
  // The fixed type itself is read-only, not disabled (Figma 24647-16547).
  const isFixed = (option: JobType) => option === lockedTo;
  const recallJob = value.recallJobId ? JOBS.find((job) => job.id === value.recallJobId) : undefined;

  const pick = (job: Job) => {
    onChange({ type: "recall", recallJobId: job.id });
    onPickJob?.(job);
  };

  // The whole CARD is the interactive surface (a no-op here — it opens Job
  // Details in a new tab); the row inside stays static but keeps its
  // open-in-tab icon (Daniel, 2026-09-08).
  const jobCard = (job: Job) => (
    <Card padding={4} onClick={() => {}}>
      <ListItem
        variant="titleCaption"
        title={joinWithSeparator(job.id, job.serviceName)}
        caption={jobCaption(job)}
        avatar={<AvatarJob size="xl" status={job.status as AvatarJobStatus} />}
        slotRight={<ListItemSlotIcon icon="arrow-up-right" />}
      />
    </Card>
  );
  const recallCard = recallJob && jobCard(recallJob);

  // A parent's help text wins over a child's (Figma 30909-56439 annotation).
  // Copy: Figma 30901-56160 (estimate / invoice), 30924-56950 (a recall = "job").
  const childHelp =
    child?.id == null ? undefined : `The job has the child ${child.kind === "recall" ? "job" : child.kind} ${child.id}`;
  const parentHelp =
    (hidesOriginCard && origin?.kind === "recall" ? `The job is a recall to the job ${origin.jobId}` : originHelpText(origin)) ??
    childHelp;

  return (
    <>
      {/* An equal-width row on desktop, stacked on mobile (Figma 24087-26056 /
          job walk 24573-30137). */}
      <Input
        label={label}
        helpText={parentHelp ?? warning}
        helpTextStatus={parentHelp == null && warning != null ? "warning" : undefined}
      >
        <RadioGroup
          orientation={mobile ? "vertical" : "horizontal"}
          value={value.type ?? undefined}
          isValid={!(showErrors && value.type == null)}
          errorMessage="Choose Type"
          onChange={(next) =>
            onChange({
              type: next as JobType,
              recallJobId: next === "recall" ? value.recallJobId : null,
            })
          }
        >
          {withJobWalk ? (
            // Job walk version (Figma 24573-30137): Service · Job walk ·
            // Recall. "Service" is the "new" value. An ARRAY, not a
            // fragment: RadioGroup clones its direct children, and
            // Children.map does not look inside a fragment.
            [
              <RadioItem
                key="new"
                value="new"
                disabled={isLocked("new")}
                readOnly={isFixed("new")}
                icon="screwdriver-wrench"
                iconPack="regular"
                label="Service"
              />,
              <RadioItem
                key="jobWalk"
                value="jobWalk"
                disabled={isLocked("jobWalk")}
                readOnly={isFixed("jobWalk")}
                icon="person-walking"
                iconPack="regular"
                label="Job walk"
              />,
            ]
          ) : (
            <RadioItem value="new" disabled={isLocked("new")} readOnly={isFixed("new")} icon="sparkle" iconPack="regular" label="New" />
          )}
          <RadioItem
            value="recall"
            disabled={isLocked("recall")}
            readOnly={isFixed("recall")}
            icon="clock-rotate-left"
            iconPack="regular"
            label="Recall"
          />
        </RadioGroup>
      </Input>

      {/* "Recall" reveals the "Recall to" input BELOW the radios, 24px under
          them; a picked job shows its Card 8px under the field (the node's
          "Recall" + "Selected" states). Required: "Choose Recall to". */}
      {value.type === "recall" && !(hidesOriginCard && origin?.kind === "recall") && (
        <div className={styles.recallContent}>
          {origin?.kind === "recall" ? null : (
            <Input label="Recall to">
              <SelectField
                value={recallJob ? joinWithSeparator(recallJob.id, recallJob.serviceName) : undefined}
                open={recallPop.open}
                isValid={!(showErrors && recallJob == null)}
                onClick={(event: MouseEvent<HTMLDivElement>) => recallPop.toggle(event.currentTarget)}
              />
            </Input>
          )}
          {recallJob &&
            (origin?.kind === "recall" ? (
              // "Create recall" flow (24579-37852): no field — the job is
              // fixed, so the label sits right on its card.
              <Input label="Recall to">{recallCard}</Input>
            ) : (
              recallCard
            ))}
        </div>
      )}

      {/* The "Recall to" list (Figma 17209-66960, 2026-12-04): search "Job...";
          no match = a caption-only "No jobs match"; a location with no
          candidates = no search and a caption-only explanation. */}
      <SelectPopoverList
        pop={recallPop}
        mobile={mobile}
        title="Recall to"
        searchable={candidates.length > 0}
        searchPlaceholder="Job..."
        noResultsState={<EmptyState caption="No jobs match" />}
        state={candidates.length === 0 ? "empty" : "default"}
        emptyState={{
          // Figma 24573-35914 (original) / 24579-37115 (job walk), 2026-12-04.
          caption: withJobWalk
            ? 'No recently finalized "Service" or "Recall" jobs in the selected service location'
            : "No recently finalized jobs in the selected service location",
        }}
      >
        <SelectListItemGroup>
          {candidates.map((job) => (
            <SelectListItem
              key={job.id}
              variant="object"
              label={joinWithSeparator(job.id, job.serviceName)}
              caption={jobCaption(job)}
              avatar={<AvatarJob size="xl" status={job.status as AvatarJobStatus} />}
              searchText={`${job.id} ${job.serviceName}`}
              selected={value.recallJobId === job.id}
              onClick={() => pick(job)}
            />
          ))}
        </SelectListItemGroup>
      </SelectPopoverList>
    </>
  );
}
