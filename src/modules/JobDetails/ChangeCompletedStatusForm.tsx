import { MouseEvent, useEffect, useState } from "react";

import Button from "../../components/Button/Button";
import Dialog from "../../components/Dialog/Dialog";
import EmptyState from "../../components/EmptyState/EmptyState";
import SelectField from "../../components/Fields/SelectField/SelectField";
import TextArea from "../../components/Fields/TextArea/TextArea";
import Input from "../../components/Input/Input";
import PopoverFooter from "../../components/Popover/PopoverFooter";
import SelectListItem from "../../components/SelectList/SelectListItem";
import SelectListItemGroup from "../../components/SelectList/SelectListItemGroup";
import { toast } from "../../components/Toast/Toaster";

import { JobSubStatusRecord } from "../../data/db/types";
import DismissCancelButton from "../shared/DismissCancelButton";
import { REASON_LIMIT, reasonLengthWarning } from "./PauseJobForm";
import { SelectPopoverList, useSelectPopover } from "../shared/selectPopover";

import styles from "./jobForm.module.scss";

export interface ChangeCompletedStatusResult {
  subStatus: string;
  reason: string;
}

interface ChangeCompletedStatusFormProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (result: ChangeCompletedStatusResult) => void;
  /** The job's current completed sub-status (the field's default). */
  initialSubStatus?: string;
  /** The company's COMPLETED sub-statuses. */
  completedSubStatuses: JobSubStatusRecord[];
  mobile?: boolean;
}

// "Change completed status" (Figma 27214-62345, file N0cgcrhj7KhBovYXySJpqZ) —
// a Completed job's menu item, for a company with completed sub-statuses.
//
// - "Completed status": single-select. Required with 2+ statuses; with ONE the
//   system picks it and the field is read-only ("The only status available").
//   Default: the job's current sub-status, else the only one, else none.
// - "Status change reason": always shown. Required only when the picked status
//   requires a reason; its help text is the status's own (`reasonLabel`), and
//   nothing without one — no generic text. Over 60 characters the help text
//   becomes a warning ("131 / 60 characters. Keep it short."); the form
//   still saves.
// - "Change completed status" (no icon) saves, closes and toasts "Completed
//   status changed". The reason becomes the Status module's message, labelled
//   "Status change reason".
export default function ChangeCompletedStatusForm({
  open,
  onClose,
  onSubmit,
  initialSubStatus = "",
  completedSubStatuses,
  mobile = false,
}: ChangeCompletedStatusFormProps) {
  // The company's own order, like the other sub-status pickers (Demo settings).
  const statuses = completedSubStatuses;
  const onlyStatus = statuses.length === 1 ? statuses[0].name : "";
  const subStatusRequired = statuses.length > 1;
  const initial = onlyStatus || (statuses.some((row) => row.name === initialSubStatus) ? initialSubStatus : "");

  const [subStatus, setSubStatus] = useState(initial);
  const [reason, setReason] = useState("");
  const [showError, setShowError] = useState(false);
  const subStatusPop = useSelectPopover(mobile);

  // A fresh open reloads the default; closing forces the select shut.
  useEffect(() => {
    if (!open) {
      subStatusPop.close();
      return;
    }
    setSubStatus(initial);
    setReason("");
    setShowError(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const picked = statuses.find((row) => row.name === subStatus);
  const reasonRequired = picked?.reasonRequired === true;
  const ownHelp = picked?.reasonLabel != null && picked.reasonLabel !== "" ? picked.reasonLabel : undefined;
  const tooLong = reason.length > REASON_LIMIT;

  const dirty = subStatus !== initial || reason !== "";
  const subStatusBad = subStatusRequired && subStatus === "";
  const reasonBad = reasonRequired && reason.trim() === "";

  const submit = () => {
    if (subStatusBad || reasonBad) {
      setShowError(true);
      return;
    }
    onSubmit({ subStatus, reason: reason.trim() });
    toast({ type: "success", title: "Completed status changed" });
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Change completed status"
      breakpoint={mobile ? "mobile" : "desktop"}
      confirmOnDismiss={dirty}
      footer={
        <PopoverFooter leadingButton={<DismissCancelButton />}>
          <Button size="lg" variant="solid" onClick={submit}>
            Change completed status
          </Button>
        </PopoverFooter>
      }
    >
      <div className={styles.form}>
        {onlyStatus !== "" ? (
          <Input label="Completed status" helpText="The only status available">
            <SelectField value={onlyStatus} readOnly />
          </Input>
        ) : (
          <Input label="Completed status">
            <SelectField
              value={subStatus || undefined}
              isValid={!(showError && subStatusBad)}
              errorMessage="Choose Completed status"
              open={subStatusPop.open}
              onClick={(e: MouseEvent<HTMLDivElement>) => subStatusPop.toggle(e.currentTarget)}
            />
          </Input>
        )}

        <Input
          label="Status change reason"
          labelCondition={reasonRequired ? undefined : "optional"}
          helpText={tooLong ? reasonLengthWarning(reason.length) : ownHelp}
          helpTextStatus={tooLong ? "warning" : undefined}
        >
          <TextArea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            isValid={!(showError && reasonBad)}
            errorMessage="Provide Status change reason"
          />
        </Input>
      </div>

      {onlyStatus === "" && (
        <SelectPopoverList
          pop={subStatusPop}
          mobile={mobile}
          title="Completed status"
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
