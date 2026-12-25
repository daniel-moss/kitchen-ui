import { MouseEvent, ReactNode, RefObject, useState } from "react";

import AvatarUser from "../../../../components/Avatar/AvatarUser";
import AvatarWarning from "../../../../components/Avatar/AvatarWarning";
import Card from "../../../../components/Card/Card";
import ListItem from "../../../../components/ListItem/ListItem";
import ListItemSlotIcon from "../../../../components/ListItem/ListItemSlotIcon";
import Button from "../../../../components/Button/Button";
import Dialog from "../../../../components/Dialog/Dialog";
import SelectField from "../../../../components/Fields/SelectField/SelectField";
import TextArea from "../../../../components/Fields/TextArea/TextArea";
import TextField from "../../../../components/Fields/TextField/TextField";
import { InputHelpTextStatus } from "../../../../components/InputHelpText/InputHelpText.types";
import Input from "../../../../components/Input/Input";
import PopoverFooter from "../../../../components/Popover/PopoverFooter";
import { Icon } from "../../../../components/Icon/Icon";
import MenuItem from "../../../../components/Menu/MenuItem";
import SelectListFooter from "../../../../components/SelectList/SelectListFooter";
import SelectListItem from "../../../../components/SelectList/SelectListItem";
import SelectListItemGroup from "../../../../components/SelectList/SelectListItemGroup";
import { EQUIPMENT_LABELS, historyOf, missingRequiredEquipmentFields, REQUIRABLE_EQUIPMENT_FIELD_LABELS } from "../../../../data/db";
import type { RequirableEquipmentField } from "../../../../data/db";
import type { Job } from "../../../../data/db";
import { users } from "../../../../data/users";
import { Breakpoint } from "../../../../hooks/useIsDesktop";
import { TEXT_SEPARATOR } from "../../../../utils/textSeparator";
import { decimalText, isMoneyText, isQuantityText, padMoneyOnBlur } from "../../../Product/NewProductForm/productRules";
import EquipmentPanel from "../../../EquipmentPanel/EquipmentPanel";
import NewEquipmentForm from "../../../NewEquipmentForm/NewEquipmentForm";
import DismissCancelButton from "../../../shared/DismissCancelButton";
import { EquipmentAvatar, equipmentCaptionText, equipmentLabel, equipmentTitle } from "../../../shared/equipmentRow";
import { editedRow, editEquipmentRecord, useEquipmentRecords, useLineEquipment } from "../lineEquipment";
import { SelectPopoverList, useSelectPopover } from "../../../shared/selectPopover";

import styles from "./LineForms.module.scss";

// The parts every job LINE ITEM edit form shares — Labor rate, Product, Other
// charge, Discount (the "Edit" sections of the four Charges module docs,
// Figma "Job Details" Page — Next Update: 27428-90512, 27831-59168,
// 27937-65412, 27940-66676).
//
//   The dialog   Dialog default: the item's name as the title (a product adds
//                "Manufacturer · Part #" as the caption), Cancel + Add — the
//                button reads "Save" when an existing line is edited. A form
//                with changes asks "Discard changes?" before it closes.
//   Money        Cost / Price / Discount — the "New labor rate" form's rules:
//                digits and a dot (a typed comma becomes a dot), 3 decimals,
//                7 digits before the dot, no minus; "$100" → "$100.00" when the
//                field loses the focus.
//   Numbers      Hours / Quantity: digits and a dot, 3 decimals, 4 digits
//                before the dot, no minus; the "decimal" keyboard.
//   Attribution  Equipment / Technician: optional, single-select, no default,
//                no search, A → Z; each shown only when the job has any.

/** The text a money field opens with — the stored number, padded to two decimals. */
export const moneyText = (value: number | undefined) => (value == null ? "" : padMoneyOnBlur(String(value)));

/** A quantity or hours number as the field shows it — "1", "0.5". */
export const numberText = (value: number | undefined) => (value == null ? "" : String(value));

/** A local Date ↔ the ISO day a line stores ("2027-01-01T00:00:00"). */
export const dayOf = (iso: string | null | undefined) => {
  if (iso == null) return null;
  const date = new Date(iso);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
};
export const isoOf = (date: Date | null) => {
  if (date == null) return null;
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T00:00:00`;
};

/**
 * "1h 30m", "30m", "0m" — the Hours help text (Figma annotation "Help Text"):
 * hours only when greater than 0, minutes only when greater than 0, and an
 * unbreakable space between the two so they never wrap apart.
 */
export function durationText(minutes: number) {
  const total = Math.round(minutes);
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0 && m === 0) return "0m";
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

/** The time logged on the job so far, in minutes — every finished session. */
export const loggedMinutes = (job: Job) =>
  historyOf(job)
    .sessions.filter((session) => session.end != null)
    .reduce((acc, session) => acc + (new Date(session.end!).getTime() - new Date(session.start).getTime()) / 60000, 0);

// ---- the dialog --------------------------------------------------------------

interface LineFormDialogProps {
  open: boolean;
  onClose: () => void;
  /** The item's name. */
  title: string;
  /** A product's "Manufacturer · Part #". */
  caption?: string;
  /** An existing line — the button reads "Save". */
  isEdit: boolean;
  /** Something changed — closing asks "Discard changes?" first. */
  dirty: boolean;
  onSubmit: () => void;
  /** A Delete in the footer's left slot, Cancel moving next to the main button. */
  onDelete?: () => void;
  /** False: no Cancel in the footer, the × is the way out (the line forms). Default true. */
  hasCancel?: boolean;
  /** The item's avatar before the title (xl), e.g. AvatarLaborRate. */
  avatar?: ReactNode;
  /** The main button on a NEW line, e.g. "Add labor rate". Default "Add". An edit always reads "Save". */
  addLabel?: string;
  breakpoint?: Breakpoint;
  bodyRef?: RefObject<HTMLDivElement>;
  children: ReactNode;
}

export function LineFormDialog({
  open,
  onClose,
  title,
  caption,
  isEdit,
  dirty,
  onSubmit,
  onDelete,
  hasCancel = true,
  avatar,
  addLabel = "Add",
  breakpoint,
  bodyRef,
  children,
}: LineFormDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      caption={caption}
      avatar={avatar}
      breakpoint={breakpoint}
      confirmOnDismiss={dirty}
      footer={
        <PopoverFooter
          // Cancel asks "Discard changes?" like the ×, through the Dialog's dismiss.
          slotLeft={
            onDelete != null ? (
              <Button size="lg" variant="danger" leftIcon="trash-can" onClick={onDelete}>
                Delete
              </Button>
            ) : hasCancel ? (
              <DismissCancelButton />
            ) : undefined
          }
        >
          {onDelete != null && hasCancel && <DismissCancelButton />}
          <Button size="lg" variant="solid" onClick={onSubmit}>
            {isEdit ? "Save" : addLabel}
          </Button>
        </PopoverFooter>
      }
    >
      <div ref={bodyRef} className={styles.fields}>
        {children}
      </div>
    </Dialog>
  );
}

/** "If an error is detected, scrolls to the first field with error." */
export const scrollToFirstError = (body: HTMLDivElement | null) =>
  body?.querySelector('[aria-invalid="true"], [class*="error"]')?.scrollIntoView({ block: "center", behavior: "smooth" });

// ---- fields ------------------------------------------------------------------

interface MoneyInputProps {
  label: string;
  /** "(optional)" after the label — Cost on a job line. */
  labelCondition?: "optional";
  value: string;
  onChange: (value: string) => void;
  /** Runs after the value is padded on blur. */
  onBlur?: () => void;
  /** "$" by default; a discount's is "−$". */
  prefix?: string;
  /** An Hourly labor rate adds "per hour". */
  perHour?: boolean;
  isValid?: boolean;
  errorMessage?: ReactNode;
  helpText?: ReactNode;
  helpTextStatus?: InputHelpTextStatus;
}

export function MoneyInput({ label, labelCondition, value, onChange, onBlur, prefix = "$", perHour = false, isValid, errorMessage, helpText, helpTextStatus }: MoneyInputProps) {
  return (
    <Input label={label} labelCondition={labelCondition} helpText={helpText} helpTextStatus={helpTextStatus}>
      <TextField
        value={value}
        onChange={(event) => {
          const next = decimalText(event.target.value);
          if (isMoneyText(next)) onChange(next);
        }}
        onBlur={() => {
          onChange(padMoneyOnBlur(value));
          onBlur?.();
        }}
        keyboard="decimal"
        prefix={prefix}
        suffix={perHour ? "per hour" : undefined}
        placeholder="0.00"
        isValid={isValid}
        errorMessage={errorMessage}
      />
    </Input>
  );
}

interface NumberInputProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  isValid?: boolean;
  errorMessage?: ReactNode;
  helpText?: ReactNode;
  helpTextStatus?: InputHelpTextStatus;
}

/** Hours / Quantity — 3 decimals, 4 digits before the dot, no minus. */
export function NumberInput({ label, value, onChange, onBlur, isValid, errorMessage, helpText, helpTextStatus }: NumberInputProps) {
  return (
    <Input label={label} helpText={helpText} helpTextStatus={helpTextStatus}>
      <TextField
        value={value}
        onChange={(event) => {
          const next = decimalText(event.target.value);
          if (isQuantityText(next)) onChange(next);
        }}
        onBlur={onBlur}
        keyboard="decimal"
        isValid={isValid}
        errorMessage={errorMessage}
      />
    </Input>
  );
}

/** Description — optional, pre-filled from the pricebook item, no limit. */
export function DescriptionInput({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <Input label="Description" labelCondition="optional">
      <TextArea value={value} onChange={(event) => onChange(event.target.value)} />
    </Input>
  );
}

/**
 * The "Doesn't match the pricebook" help text — Cost and Subtype (Figma
 * "Shared Fields" Cost 3054-8673 / Subtype 3060-14052, 2026-12-23): status
 * info. "Edit pricebook" opens the pricebook item — a labor rate opens its
 * side panel above the dialog; the other types have no panel yet, so their
 * link does nothing. The link is only shown with "Pricebook Edit" Full.
 * When it shows is the caller's rule.
 */
export function costMismatchHelp(onOpenItem?: () => void, canEdit = true) {
  return (
    <>
      {"Doesn't match the pricebook"}
      {canEdit && (
        <>
          {TEXT_SEPARATOR}
          <button type="button" className={styles.inlineLink} onClick={onOpenItem}>
            Edit pricebook
          </button>
        </>
      )}
    </>
  );
}

// ---- attribution ---------------------------------------------------------------

interface AttributionFieldsProps {
  job: Job;
  equipmentId: string | undefined;
  onEquipmentChange: (id: string | undefined) => void;
  technicianId: number | undefined;
  onTechnicianChange: (id: number | undefined) => void;
  mobile: boolean;
  /**
   * The form was submitted with problems: a picked piece that would JOIN the
   * job while missing required fields shows "Fill in the missing details".
   * Check it with `useAttributionBlocked`.
   */
  showErrors?: boolean;
  /**
   * The labels without "attribution" — the side panel's "Attribution" dialog
   * (Figma 28009-16862), whose title already says it.
   */
  shortLabels?: boolean;
}

/** "Missing manufacturer, model number" — two names and "N more" past three (Figma 3434-36823). */
const missingFieldsText = (fields: RequirableEquipmentField[]) => {
  // Lower case inside the sentence: "Missing manufacturer, model number".
  const names = fields.map((field) => REQUIRABLE_EQUIPMENT_FIELD_LABELS[field].toLowerCase());
  return names.length <= 3 ? `Missing ${names.join(", ")}` : `Missing ${names.slice(0, 2).join(", ")} and ${names.length - 2} more`;
};

/**
 * The picked piece blocks the save: it would JOIN the job (open attribution,
 * not on the job yet) and misses one of the company's required fields
 * (production `validate_line_item_equipment`). A piece already on the job only
 * shows the warning. Checked on submit.
 */
export function useAttributionBlocked(job: Job): (equipmentId: string | undefined) => boolean {
  const { isOpen, isOnJob, find } = useLineEquipment(job);
  // Read through the session's side-panel edits, like the card.
  const recordOf = useEquipmentRecords(job.locationId);
  return (equipmentId) => {
    const piece = find(equipmentId);
    if (piece == null || !isOpen || isOnJob(piece.id)) return false;
    return missingRequiredEquipmentFields(recordOf(piece)).length > 0;
  };
}

/**
 * "Equipment attribution" and "Technician attribution". Single-select, no
 * default, always optional (Figma 3434-36823 / 3434-37176). Both fields are
 * clearable — the field's own × empties them.
 *
 * Equipment: what the list offers is the company's "Open equipment
 * attribution" (./lineEquipment) — ON, every piece at the service location
 * plus an "Add equipment" footer; OFF, only the job's equipment, and the field
 * is hidden when the job has none. A picked piece shows as a Card 12px under
 * the field that opens its Equipment side panel; a piece missing required
 * fields turns it into the warning Card with "Missing …" in the banner.
 *
 * Technician: the job's assignees, hidden when the job has none.
 */
export function AttributionFields({
  job,
  equipmentId,
  onEquipmentChange,
  technicianId,
  onTechnicianChange,
  mobile,
  showErrors = false,
  shortLabels = false,
}: AttributionFieldsProps) {
  const equipmentPop = useSelectPopover(mobile);
  const techPop = useSelectPopover(mobile);
  const [createOpen, setCreateOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);

  const { options, onCreate, onEdit, locationLabel, find } = useLineEquipment(job);
  const blocked = useAttributionBlocked(job);
  // "Add equipment": closes the list, opens the New-equipment form; the
  // created piece is selected and joins the job when the line is saved.
  const openCreate = () => {
    equipmentPop.close();
    setCreateOpen(true);
  };
  const assignees = users.filter((user) => job.assigneeIds?.includes(user.id)).sort((a, b) => a.name.localeCompare(b.name));
  const picked = find(equipmentId);
  const recordOf = useEquipmentRecords(job.locationId);
  const record = picked != null ? recordOf(picked) : undefined;
  const equipment = picked != null && record != null ? editedRow(picked, record) : picked;
  const missing = record != null ? missingRequiredEquipmentFields(record) : [];
  const technician = assignees.find((user) => user.id === technicianId);
  const equipmentFieldLabel = shortLabels ? "Equipment" : "Equipment attribution";
  const techFieldLabel = shortLabels ? "Technician" : "Technician attribution";
  // OFF hides the field when the job has none; ON keeps it while the location
  // has a piece or one can be created. A piece already picked keeps it too.
  const showEquipment = options.length > 0 || onCreate != null || picked != null;

  return (
    <>
      {showEquipment && (
        <div className={styles.attribution}>
          <Input label={equipmentFieldLabel} labelCondition="optional">
            <SelectField
              value={equipment != null ? equipmentLabel(equipment) : undefined}
              open={equipmentPop.open}
              onClick={(event: MouseEvent<HTMLDivElement>) => equipmentPop.toggle(event.currentTarget)}
              isClearable
              onClear={() => onEquipmentChange(undefined)}
              isValid={!(showErrors && blocked(equipmentId))}
              errorMessage="Fill in the missing details"
            />
          </Input>
          {equipment != null && (
            <Card
              padding={4}
              onClick={() => setPanelOpen(true)}
              status={missing.length > 0 ? "warning" : undefined}
              alertRing={missing.length > 0}
              banner={missing.length > 0 ? { children: missingFieldsText(missing) } : undefined}
            >
              <ListItem
                variant="titleCaption"
                title={equipmentTitle(equipment)}
                caption={equipmentCaptionText(equipment)}
                avatar={missing.length > 0 ? <AvatarWarning size="xl" /> : <EquipmentAvatar equipment={equipment} />}
                slotRight={<ListItemSlotIcon icon="angle-right" />}
              />
            </Card>
          )}
          <SelectPopoverList
            pop={equipmentPop}
            mobile={mobile}
            // The drawer title follows the field label (Figma: "Title: Equipment attribution").
            title={equipmentFieldLabel}
            // The same footer MenuItem on both breakpoints (the node's two SelectLists).
            footer={
              onCreate != null ? (
                <SelectListFooter>
                  <MenuItem label="Add equipment" slotLeft={<Icon icon="plus" pack="regular" size={14} container="square" />} onClick={openCreate} />
                </SelectListFooter>
              ) : undefined
            }
          >
            <SelectListItemGroup>
              {options.map((row) => (
                <SelectListItem
                  key={row.id}
                  variant="object"
                  label={equipmentTitle(row)}
                  caption={equipmentCaptionText(row)}
                  avatar={<EquipmentAvatar equipment={row} />}
                  selected={row.id === equipmentId}
                  onClick={() => {
                    onEquipmentChange(row.id);
                    equipmentPop.close();
                  }}
                />
              ))}
            </SelectListItemGroup>
          </SelectPopoverList>
          {onCreate != null && (
            <NewEquipmentForm
              open={createOpen}
              onClose={() => setCreateOpen(false)}
              location={locationLabel}
              onCreated={(values) => onEquipmentChange(onCreate(values).id)}
              breakpoint={mobile ? "mobile" : "desktop"}
            />
          )}
          {/* The Card opens the piece's side panel; its General and Notes forms
              can fill in the missing fields, which clears the warning. */}
          {record != null && (
            <EquipmentPanel
              open={panelOpen}
              onClose={() => setPanelOpen(false)}
              equipment={record}
              breakpoint={mobile ? "mobile" : "desktop"}
              onSaveDetails={(edits) => {
                editEquipmentRecord(record.id, edits);
                if (picked != null) onEdit?.(editedRow(picked, { ...record, ...edits }));
              }}
              onSaveLabels={(labels) =>
                editEquipmentRecord(record.id, {
                  labelIds: EQUIPMENT_LABELS.filter((label) => labels.includes(label.name)).map((label) => label.id),
                })
              }
              onSaveNotes={(notes) => editEquipmentRecord(record.id, { notes: notes === "" ? undefined : notes })}
            />
          )}
        </div>
      )}

      {assignees.length > 0 && (
        <>
          <Input label={techFieldLabel} labelCondition="optional">
            <SelectField
              value={technician?.name}
              slotLeft={technician != null ? <AvatarUser size="xs" imageSrc={technician.avatar} /> : undefined}
              open={techPop.open}
              onClick={(event: MouseEvent<HTMLDivElement>) => techPop.toggle(event.currentTarget)}
              isClearable
              onClear={() => onTechnicianChange(undefined)}
            />
          </Input>
          <SelectPopoverList pop={techPop} mobile={mobile} title={techFieldLabel}>
            <SelectListItemGroup>
              {assignees.map((user) => (
                <SelectListItem
                  key={user.id}
                  variant="default"
                  label={user.name}
                  slotLeft={<AvatarUser size="xs" imageSrc={user.avatar} />}
                  selected={user.id === technicianId}
                  onClick={() => {
                    onTechnicianChange(user.id);
                    techPop.close();
                  }}
                />
              ))}
            </SelectListItemGroup>
          </SelectPopoverList>
        </>
      )}
    </>
  );
}

/** "Est. duration: 1h 30m · Total logged: 14h 38m" — the Hours help text. */
export const hoursHelpText = (job: Job) =>
  `Est. duration: ${durationText(job.durationMinutes ?? 0)}${TEXT_SEPARATOR}Total logged: ${durationText(loggedMinutes(job))}`;
