import { MouseEvent, useEffect, useState } from "react";

import Button from "../../components/Button/Button";
import Dialog from "../../components/Dialog/Dialog";
import EmptyState from "../../components/EmptyState/EmptyState";
import GroupLabel from "../../components/GroupLabel/GroupLabel";
import SelectField from "../../components/Fields/SelectField/SelectField";
import TextArea from "../../components/Fields/TextArea/TextArea";
import Input from "../../components/Input/Input";
import PopoverFooter from "../../components/Popover/PopoverFooter";
import SelectListItem from "../../components/SelectList/SelectListItem";
import SelectListItemGroup from "../../components/SelectList/SelectListItemGroup";
import { toast } from "../../components/Toast/Toaster";


import DismissCancelButton from "../shared/DismissCancelButton";
import { SelectPopoverList, useSelectPopover } from "../shared/selectPopover";

import { COMPANY, GENERIC_REASON_HELP, isInternalHold, subStatusesAsked, subStatusesFor } from "../../data/db";
import type { JobSubStatusRecord } from "../../data/db/types";

import CheckInOutField, { CheckInOutResult, checkInAfterFor, checkInDefaults, useCheckInOut } from "./CheckInOutField";
import styles from "./jobForm.module.scss";

// The sub-statuses available per pause Type (placeholder demo values).
// The reasons each pause type offers, from the database (2026-09-28 — they used
// to be invented here and did not match the workspace's own list). The form has
// ONE "on hold" type; the database splits hold reasons by who is being waited
// on, so both kinds are offered together and `isInternalHold` tells them apart
// again wherever the colour matters.
// The company's own order (Demo settings, 2026-12-03) — no longer A to Z.
const byName = (rows: JobSubStatusRecord[]) => rows;

/**
 * How each dialog's status list is GROUPED, each group in the company's own
 * order (Figma 27189-56911: "Shown in company order"). Quick-pause is one plain list; ON HOLD shows two
 * labelled groups — "External" waits on the client, "Internal" waits on us
 * (Daniel, 2026-10-05; Figma 24964-47219). The split is the database's own:
 * the two hold parents.
 */
export const statusRows = (type: PauseType): { label?: string; rows: JobSubStatusRecord[] }[] =>
  // A function, read at use time: the Demo settings page edits the list.
  type === "quick-pause"
    ? [{ rows: byName(subStatusesFor("quickPaused")) }]
    : [
        { label: "External", rows: byName(subStatusesFor("onHoldExternal")) },
        { label: "Internal", rows: byName(subStatusesFor("onHoldInternal")) },
      ];

/** The reason's preferred length (Figma 27189-56683): longer only WARNS. */
export const REASON_LIMIT = 60;
/** The over-limit warning that replaces a reason's help text (Figma "Long
 *  Content", Hold reason + Status change reason, 2026-12-03). It never blocks. */
export const reasonLengthWarning = (length: number) => `${length} / ${REASON_LIMIT} characters. Keep it short.`;

/**
 * Which "On hold" reasons wait on something INSIDE the company. The Job
 * lifecycle module colors those rows brown instead of crimson (the DS
 * `BadgeJobStatus` on-hold variants); the rest wait on the client and stay
 * crimson.
 *
 * It now ASKS THE DATABASE (2026-09-28), which stores the kind on the reason
 * itself — exactly as the real app does — instead of keeping a hand-written
 * list of names here that had to be kept in step.
 */
export const isInternalOnHold = (name: string): boolean => isInternalHold(name);

interface PauseJobFormProps {
  open: boolean;
  onClose: () => void;
  /**
   * Pauses with the chosen Type (quick-pause | on-hold), sub-status and reason,
   * plus the viewer's Check In / Out outcome.
   */
  onPause: (type: string, subStatus: string, reason: string, clock: CheckInOutResult) => void;
  /** The viewer is an ASSIGNEE: the Check In / Out control shows. Default true. */
  showCheckIn?: boolean;
  /** The viewer's running session ("Working: 01:30:05"); null = checked out. */
  runningSession?: string | null;
  mobile?: boolean;
  /**
   * WHICH dialog this is. "Pause" and "Hold" are two menu items opening two
   * dialogs (Figma 24058-15840 / 24963-43684, 2026-10-05) — the Pause-type
   * RadioGroup is gone, so the entry point decides and every label follows.
   */
  type?: PauseType;
}

export type PauseType = "quick-pause" | "on-hold";

/** The copy each dialog carries. Everything else about them is identical. */
export const PAUSE_COPY: Record<PauseType, {
  title: string;
  submit: string;
  /** The primary button's left icon — its status icon (Figma 24058-15850 / 24963-43688). */
  submitIcon: string;
  statusLabel: string;
  reasonLabel: string;
  reasonHelp: string;
  /** The success toast's title (Figma 24058-15851 / 24963-43689). */
  toast: string;
  enabled: boolean;
  required: boolean;
}> = {
  "quick-pause": {
    title: "Pause job",
    submit: "Pause",
    submitIcon: "circle-pause",
    statusLabel: "Pause status",
    reasonLabel: "Pause reason",
    // The company's generic text, editable on Demo settings (2026-11-14).
    get reasonHelp() {
      return GENERIC_REASON_HELP.pause;
    },
    toast: "Job paused",
    // Getters: the Demo's "Demo settings" page changes COMPANY at run time.
    get enabled() {
      return subStatusesAsked("quickPaused");
    },
    // Production: asked = required (no optional setting).
    required: true,
  },
  "on-hold": {
    title: "Hold job",
    submit: "Hold",
    submitIcon: "circle-stop",
    statusLabel: "Hold status",
    reasonLabel: "Hold reason",
    get reasonHelp() {
      return GENERIC_REASON_HELP.hold;
    },
    // "is on hold", not "put on hold" (Figma 24963-43689).
    toast: "Job is on hold",
    get enabled() {
      return subStatusesAsked("onHold");
    },
    required: true,
  },
};

/**
 * The Pause / Hold FIELDS and their rules — the status select (+ its list), the
 * reason and the Check In / Out control. Split out of the dialog on 2026-11-14
 * so the "Hold job" Detailed flow's Status step (Figma 27267-70070) is the same
 * build. The caller renders `fields` and `list`, calls `validate()` on submit
 * and reads the values from `result()`.
 */
export function usePauseFields({
  open,
  type,
  showCheckIn,
  runningSession,
  mobile,
}: {
  open: boolean;
  type: PauseType;
  showCheckIn: boolean;
  runningSession: string | null;
  mobile: boolean;
}) {
  const copy = PAUSE_COPY[type];
  // Pause status (Figma 27189-56150): shown when the company has sub-statuses
  // for this status; required when it requires them AND there are 2+ to
  // choose from; with exactly one required, the system picks it (read-only).
  const groups = statusRows(type);
  const statuses = groups.flatMap((group) => group.rows);
  const asksStatus = copy.enabled && statuses.length > 0;
  const onlyStatus = asksStatus && copy.required && statuses.length === 1 ? statuses[0].name : "";
  const statusRequired = asksStatus && copy.required && statuses.length > 1;

  const [subStatus, setSubStatus] = useState(onlyStatus);
  const [reason, setReason] = useState("");
  // Check in / out default: the picked sub-status's rule, else the company's
  // Pause or Hold rule (Demo settings, Daniel 2026-11-14).
  const clock = useCheckInOut({
    open,
    shown: showCheckIn,
    checkedIn: runningSession != null,
    defaults: checkInDefaults(
      checkInAfterFor(type === "on-hold" ? "hold" : "pause", statuses.find((row) => row.name === subStatus)),
    ),
  });
  const [showError, setShowError] = useState(false);
  const subStatusPop = useSelectPopover(mobile);

  useEffect(() => {
    if (open) return;
    setSubStatus(onlyStatus);
    setReason("");
    setShowError(false);
    subStatusPop.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Pause reason (Figma 27189-56683): always shown; required only when the
  // PICKED sub-status requires a reason. A sub-status's own label replaces the
  // default help text, and past 60 characters a warning replaces either — it
  // never blocks the form.
  const picked = statuses.find((row) => row.name === subStatus);
  const reasonRequired = picked?.reasonRequired === true;
  const customHelp = picked?.reasonLabel != null && picked.reasonLabel !== "" ? picked.reasonLabel : undefined;
  const tooLong = reason.length > REASON_LIMIT;
  const reasonHelp = tooLong
    ? reasonLengthWarning(reason.length)
    : (customHelp ?? (copy.reasonHelp || undefined));

  const dirty = subStatus !== onlyStatus || reason !== "" || clock.dirty;

  const statusBad = statusRequired && subStatus === "";
  const reasonBad = reasonRequired && reason.trim() === "";

  const fields = (
    <>
      {/* The Pause-TYPE RadioGroup is gone (Daniel, 2026-10-05): Pause and
          Hold are two dialogs now, so the entry point already said which. */}
      {asksStatus &&
        (onlyStatus !== "" ? (
          <Input label={copy.statusLabel} helpText="The only status available">
            <SelectField value={onlyStatus} readOnly />
          </Input>
        ) : (
          <Input label={copy.statusLabel} labelCondition={statusRequired ? undefined : "optional"}>
            <SelectField
              value={subStatus || undefined}
              isValid={!(showError && statusBad)}
              errorMessage={`Choose ${copy.statusLabel}`}
              open={subStatusPop.open}
              onClick={(e: MouseEvent<HTMLDivElement>) => subStatusPop.toggle(e.currentTarget)}
            />
          </Input>
        ))}

      <Input
        label={copy.reasonLabel}
        labelCondition={reasonRequired ? undefined : "optional"}
        helpText={reasonHelp}
        helpTextStatus={tooLong ? "warning" : undefined}
      >
        <TextArea value={reason} onChange={(e) => setReason(e.target.value)} isValid={!(showError && reasonBad)} />
      </Input>

      {/* Check In / Out (Figma 27163-52433): only for an assignee. */}
      {showCheckIn && (
        <CheckInOutField
          runningSession={runningSession}
          choice={clock.choice}
          onChoiceChange={(choice) => {
            clock.setChoice(choice);
            setShowError(false);
          }}
          status={clock.status}
          onStatusChange={(status) => {
            clock.setStatus(status);
            setShowError(false);
          }}
          showError={showError}
          mobile={mobile}
        />
      )}
    </>
  );

  const list =
    asksStatus && onlyStatus === "" ? (
      <SelectPopoverList
        pop={subStatusPop}
        mobile={mobile}
        title={copy.statusLabel}
        searchable
        searchPlaceholder="Status..."
        noResultsState={<EmptyState caption="No statuses match" />}
      >
        {/* A group shows only when it holds a status (Figma 27189-56903). */}
        {groups.filter((group) => group.rows.length > 0).map((group) => (
          <SelectListItemGroup
            key={group.label ?? "all"}
            label={group.label == null ? undefined : <GroupLabel variant="secondary" label={group.label} />}
          >
            {group.rows.map(({ name }) => (
              <SelectListItem
                key={name}
                label={name}
                selected={name === subStatus}
                onClick={() => {
                  setSubStatus(name);
                  setShowError(false);
                  subStatusPop.close();
                }}
              />
            ))}
          </SelectListItemGroup>
        ))}
      </SelectPopoverList>
    ) : null;

  return {
    copy,
    fields,
    list,
    dirty,
    /** Shows the errors and returns false when something required is missing. */
    validate: () => {
      if (statusBad || reasonBad || clock.statusBad) {
        setShowError(true);
        return false;
      }
      return true;
    },
    result: () => ({ subStatus, reason, clock: clock.result() }),
  };
}

// "Pause job" form (Figma 24058-15840, re-read 2026-10-26): the Pause status
// select (only where the company has pause sub-statuses), the Pause reason, and
// — for an assignee — the shared Check In / Out control. Its default (Figma
// annotation): "Check out" when checked in, "Stay checked out" when checked
// out. "Hold job" is the same build with the Hold copy.
export default function PauseJobForm({
  open,
  onClose,
  onPause,
  showCheckIn = true,
  runningSession = null,
  mobile = false,
  type = "quick-pause",
}: PauseJobFormProps) {
  const pauseFields = usePauseFields({ open, type, showCheckIn, runningSession, mobile });
  const { copy } = pauseFields;

  const pause = () => {
    if (!pauseFields.validate()) return;
    const { subStatus, reason, clock } = pauseFields.result();
    onPause(type, subStatus, reason, clock);
    toast({ type: "success", title: copy.toast });
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={copy.title}
      breakpoint={mobile ? "mobile" : "desktop"}
      confirmOnDismiss={pauseFields.dirty}
      footer={
        <PopoverFooter leadingButton={<DismissCancelButton />}>
          {/* Solid, like the Figma buttons (24058-15849 / 24963-43684). */}
          <Button size="lg" variant="solid" leftIcon={copy.submitIcon} leftIconPack="solid" onClick={pause}>
            {copy.submit}
          </Button>
        </PopoverFooter>
      }
    >
      <div className={styles.form}>{pauseFields.fields}</div>
      {pauseFields.list}
    </Dialog>
  );
}
