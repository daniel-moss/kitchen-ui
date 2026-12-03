import { MouseEvent, useEffect, useState } from "react";

import AlertBanner from "../../components/AlertBanner/AlertBanner";
import Button from "../../components/Button/Button";
import Dialog from "../../components/Dialog/Dialog";
import EmptyState from "../../components/EmptyState/EmptyState";
import SelectField from "../../components/Fields/SelectField/SelectField";
import TextArea from "../../components/Fields/TextArea/TextArea";
import { Icon } from "../../components/Icon/Icon";
import Input from "../../components/Input/Input";
import PopoverFooter from "../../components/Popover/PopoverFooter";
import SelectListItem from "../../components/SelectList/SelectListItem";
import SelectListItemGroup from "../../components/SelectList/SelectListItemGroup";
import { toast } from "../../components/Toast/Toaster";

import { GENERIC_REASON_HELP } from "../../data/db";
import { JobSubStatusRecord } from "../../data/db/types";
import DismissCancelButton from "../shared/DismissCancelButton";
import { SelectPopoverList, useSelectPopover } from "../shared/selectPopover";
import CheckInOutField, { checkInAfterFor, checkInDefaults, useCheckInOut } from "./CheckInOutField";

import styles from "./jobForm.module.scss";

// The demo company has NO active sub-statuses (Daniel, 2026-09-28): the tech's
// CHECK-IN status — Travelling / Working, in the card below — already says what
// they are doing. So on the page the "Active status" field never shows; the
// form still follows every Figma rule for a company that has them (27154-50245),
// and the stories show those states.

interface StartJobFormProps {
  open: boolean;
  onClose: () => void;
  /**
   * Starts (or resumes) the job. `checkIn` = "Check in" was picked;
   * `status` = the chosen check-in status ("" when not checking in).
   */
  onStart: (reason: string, checkIn: boolean, status: string, subStatus?: string, checkOut?: boolean) => void;
  mobile?: boolean;
  /** Dialog title. Default "Start job". */
  title?: string;
  /** Primary button copy. Default "Start" (Figma 24042-17549). */
  submitLabel?: string;
  /**
   * Primary button's left icon. Default "circle-play" (Figma 24042-14995) —
   * it fits Start and the Resume reuse alike. Pass "" for none.
   */
  submitIcon?: string;
  /**
   * Which action this dialog is — picks the company's check in / out rule.
   * Default "start"; the Resume reuse passes "resume".
   */
  action?: "start" | "resume";
  /** The reason TextArea's label. Default "Start reason". */
  reasonLabel?: string;
  /**
   * The reason's GENERIC help text — shown when the picked sub-status has no
   * help text of its own (Daniel, 2026-11-14). Default the company's Start
   * text (`GENERIC_REASON_HELP.start`, set on Demo settings).
   */
  reasonHelp?: string;
  /** Success toast title. Default "Job started" (Figma 24045-12359). */
  toastTitle?: string;
  /**
   * Optional info AlertBanner above the fields, dismissible. Resuming a
   * COMPLETED job uses it to warn that a new signature is needed
   * (Figma 24567-140277); plain Start / Resume have no banner.
   */
  banner?: string;
  /**
   * The company's ACTIVE sub-statuses. Sub-statuses are a per-company switch
   * (`CompanySettings.subStatuses`): where active ones are configured, the job
   * REQUIRES one to start or resume, and this adds the "Active status" select
   * above the reason (Figma 24042-18897, error 24422-26522, list 24044-14180).
   *
   * The demo company has the active half ON (Daniel, 2026-11-12), so the page
   * passes the active list. A company with it off passes nothing and the field
   * never renders.
   */
  activeSubStatuses?: JobSubStatusRecord[];
  /**
   * The active sub-status is REQUIRED (production: asked = required).
   * Off → the field is "(optional)". On with ONE sub-status → the system picks
   * it: the field is read-only, "The only status available". Default true.
   */
  activeStatusRequired?: boolean;
  /**
   * The Check In / Out control — only for a viewer who is an ASSIGNEE (Figma
   * 27163-52433). Default true.
   */
  showCheckIn?: boolean;
  /**
   * The viewer's running session ("Working: 01:30:05") — the control shows its
   * checked-in state. Null = checked out. Default null.
   */
  runningSession?: string | null;
}

// The "Start job" form (Figma 24048-13283, re-read 2026-10-25): Active status
// select + Start reason + the shared Check In / Out control.
// The SAME form serves "Resume job"
// (Figma 24096-19684) via the copy props — resuming a PAUSED job has no banner,
// resuming a COMPLETED one passes `banner` (Figma 24567-140277).
export default function StartJobForm({
  open,
  onClose,
  onStart,
  mobile = false,
  title = "Start job",
  submitLabel = "Start",
  submitIcon = "circle-play",
  reasonLabel = "Start reason",
  action = "start",
  reasonHelp: genericReasonHelpProp,
  toastTitle,
  banner,
  activeSubStatuses = [],
  activeStatusRequired = true,
  showCheckIn = true,
  runningSession = null,
}: StartJobFormProps) {
  const toastTitle_ = toastTitle ?? "Job started";
  // Active status (Figma 27154-50245): shown when the company has active
  // sub-statuses; required when it requires them AND there are 2+ to choose
  // from; with exactly one required, the system picks it (read-only).
  // The company's own order (Demo settings, 2026-12-03) — no longer A to Z.
  const statuses = activeSubStatuses;
  const asksSubStatus = statuses.length > 0;
  const onlyStatus = activeStatusRequired && statuses.length === 1 ? statuses[0].name : "";
  const subStatusRequired = activeStatusRequired && statuses.length > 1;

  const [reason, setReason] = useState("");
  const [showError, setShowError] = useState(false);
  const [bannerShown, setBannerShown] = useState(true);
  const [subStatus, setSubStatus] = useState(onlyStatus);
  // Check in / out default: the picked sub-status's rule, else the company's
  // rule for Start or Resume (Demo settings, Daniel 2026-11-14).
  const clock = useCheckInOut({
    open,
    shown: showCheckIn,
    checkedIn: runningSession != null,
    defaults: checkInDefaults(checkInAfterFor(action, statuses.find((row) => row.name === subStatus))),
  });
  const subStatusPop = useSelectPopover(mobile);

  // A fresh open resets the draft; closing also forces the nested selects shut.
  useEffect(() => {
    if (open) return;
    setReason("");
    setShowError(false);
    setBannerShown(true);
    setSubStatus(onlyStatus);
    subStatusPop.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Start reason (Figma 27154-51867): always shown; required only when the
  // PICKED sub-status requires a reason. Its custom label is the help text.
  const picked = statuses.find((row) => row.name === subStatus);
  const reasonRequired = picked?.reasonRequired === true;
  // The sub-status's own help text, else the generic one (Daniel, 2026-11-14).
  const genericReasonHelp = (genericReasonHelpProp ?? GENERIC_REASON_HELP.start) || undefined;
  const reasonHelp = picked?.reasonLabel != null && picked.reasonLabel !== "" ? picked.reasonLabel : genericReasonHelp;

  const dirty = reason !== "" || clock.dirty || subStatus !== onlyStatus;

  const subStatusBad = subStatusRequired && subStatus === "";
  const reasonBad = reasonRequired && reason.trim() === "";

  const start = () => {
    if (subStatusBad || reasonBad || clock.statusBad) {
      setShowError(true);
      return;
    }
    onStart(reason, clock.checkIn, clock.checkIn ? clock.status : "", subStatus, clock.checkOut);
    toast({ type: "success", title: toastTitle_ });
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      breakpoint={mobile ? "mobile" : "desktop"}
      confirmOnDismiss={dirty}
      footer={
        <PopoverFooter leadingButton={<DismissCancelButton />}>
          <Button size="lg" variant="solid" leftIcon={submitIcon === "" ? undefined : submitIcon}
            // Solid, like the Figma button (24042-18897, re-read 2026-10-26).
            leftIconPack="solid"
            onClick={start}
          >
            {submitLabel}
          </Button>
        </PopoverFooter>
      }
    >
      <div className={styles.form}>
        {banner != null && bannerShown && (
          <AlertBanner orientation="vertical" status="info" onDismiss={() => setBannerShown(false)}>
            {banner}
          </AlertBanner>
        )}

        {/* "Active status" — only for companies that configure active
            sub-statuses (Figma 27154-50245). */}
        {asksSubStatus &&
          (onlyStatus !== "" ? (
            <Input label="Active status" helpText="The only status available">
              <SelectField value={onlyStatus} readOnly />
            </Input>
          ) : (
            <Input label="Active status" labelCondition={subStatusRequired ? undefined : "optional"}>
              <SelectField
                value={subStatus || undefined}
                isValid={!(showError && subStatusBad)}
                errorMessage="Choose Active status"
                open={subStatusPop.open}
                onClick={(e: MouseEvent<HTMLDivElement>) => subStatusPop.toggle(e.currentTarget)}
              />
            </Input>
          ))}

        <Input label={reasonLabel} labelCondition={reasonRequired ? undefined : "optional"} helpText={reasonHelp}>
          <TextArea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            isValid={!(showError && reasonBad)}
          />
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
      </div>

      {/* The Active-status picker — desktop card / mobile drawer. */}
      {asksSubStatus && onlyStatus === "" && (
        <SelectPopoverList
          pop={subStatusPop}
          mobile={mobile}
          title="Active status"
          searchable
          searchPlaceholder="Status..."
          noResultsState={<EmptyState caption="No statuses match" />}
        >
          <SelectListItemGroup>
            {statuses.map(({ name }) => (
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
        </SelectPopoverList>
      )}
    </Dialog>
  );
}
