import { useEffect, useState } from "react";

import Button from "../components/Button/Button";
import DisplayModule from "../components/DisplayModule/DisplayModule";
import EmptyState from "../components/EmptyState/EmptyState";
import Dialog from "../components/Dialog/Dialog";
import TextField from "../components/Fields/TextField/TextField";
import IconButton from "../components/IconButton/IconButton";
import Input from "../components/Input/Input";
import ItemGroup from "../components/ItemGroup/ItemGroup";
import ListItem from "../components/ListItem/ListItem";
import PopoverFooter from "../components/Popover/PopoverFooter";
import Prompt from "../components/Prompt/Prompt";
import RadioGroup from "../components/Radio/RadioGroup";
import RadioItem from "../components/Radio/RadioItem";
import { toast } from "../components/Toast/Toaster";
import HoverTooltip from "../components/Tooltip/HoverTooltip";
import { CheckInAction, CheckInAfter, JobSubStatusRecord, SubStatusParent } from "../data/db";
import { joinWithSeparator } from "../utils/textSeparator";

import { useCompanySettings } from "./store/CompanySettingsStore";

import styles from "./DemoSettingsPage.module.scss";

// The sub-status LISTS of the Demo settings page (Daniel, 2026-11-14). Under
// each sub-status switch, while it is on: the company's sub-statuses of that
// kind, each with its reason rules — whether the reason is required, and an
// optional help text for the reason field. Without one, the dialog shows its
// own GENERIC help text. A row click edits; the × removes; "Add status" adds.
//
// Reorderable (Daniel, 2026-12-03): the dialogs list sub-statuses in this
// order. Figma 27189-56157 and production list them A to Z.

/** The statuses on the Sub-statuses tab, and the database parents each one covers. */
export type SubStatusKind = "active" | "quickPaused" | "onHold" | "completed";

export const SUB_STATUS_PARENTS: Record<SubStatusKind, SubStatusParent[]> = {
  active: ["active"],
  quickPaused: ["quickPaused"],
  onHold: ["onHoldExternal", "onHoldInternal"],
  // Production supports it (since 2026-09-28); the demo flows come later
  // (Daniel, 2026-12-03). The demo company has none yet.
  completed: ["completed"],
};

/** The actions each switch's generic check in / out rule covers. */
const CHECK_IN_ACTIONS: Record<SubStatusKind, { action: CheckInAction; label: string; also?: string }[]> = {
  active: [
    { action: "start", label: "Start", also: "Change active status follows it too" },
    { action: "resume", label: "Resume" },
  ],
  quickPaused: [{ action: "pause", label: "Pause", also: "Change pause status follows it too" }],
  onHold: [{ action: "hold", label: "Hold", also: "Change hold status follows it too" }],
  // Production: a completed sub-status cannot be billable or travel time, so
  // it has no check in / out rule.
  completed: [],
};

/** The check in / out options — icons from the job activity log's check-in / check-out events. */
const CHECK_IN_ICON: Record<CheckInAfter, string> = { in: "arrow-right-to-arc", out: "arrow-left-from-arc" };

const CHECK_IN_OPTIONS: { value: CheckInAfter; label: string; icon: string }[] = [
  { value: "in", label: "Checked in", icon: CHECK_IN_ICON.in },
  { value: "out", label: "Checked out", icon: CHECK_IN_ICON.out },
];

const checkInLabel = (after: CheckInAfter) => (after === "in" ? "Checked in" : "Checked out");

/**
 * The generic reason help texts of one switch's dialogs — shown when the
 * picked sub-status has no help text of its own, or none is picked. They
 * apply whether the sub-status switch is on or off: the reason field is
 * always there. Empty = no help text.
 */
export function GenericRulesFields({ kind, mobile }: { kind: SubStatusKind; mobile: boolean }) {
  const { settings, update } = useCompanySettings();
  return (
    <>
      {/* The generic check in / out rule per action (Daniel, 2026-11-14): only
          the dialog's PRESELECTED option — the tech can pick the other. */}
      {CHECK_IN_ACTIONS[kind].map(({ action, label, also }) => (
        // Horizontal radios with the activity log's check-in / out icons
        // (Daniel, 2026-12-03 — it was a SelectField).
        <Input
          key={action}
          label={`After ${label}, the tech is`}
          helpText={`The preselected Check in / out option${also != null ? `. ${also}` : ""}`}
        >
          <RadioGroup
            orientation="horizontal"
            value={settings.checkInAfter[action]}
            onChange={(next) => update({ checkInAfter: { ...settings.checkInAfter, [action]: next as CheckInAfter } })}
          >
            {CHECK_IN_OPTIONS.map((option) => (
              <RadioItem key={option.value} value={option.value} label={option.label} icon={option.icon} />
            ))}
          </RadioGroup>
        </Input>
      ))}
    </>
  );
}

// Horizontal radios (Daniel, 2026-12-03 — it was a SelectField), each with the
// on hold glyph in its badge color (AvatarJob's status colors).
const HOLD_TYPES: { value: SubStatusParent; label: string; iconColor: string }[] = [
  { value: "onHoldExternal", label: "External", iconColor: "var(--crimson-a9)" },
  { value: "onHoldInternal", label: "Internal", iconColor: "var(--brown-a9)" },
];

const holdTypeLabel = (parent: SubStatusParent) => (parent === "onHoldInternal" ? "Internal" : "External");

const hasHelp = (sub: JobSubStatusRecord) => sub.reasonLabel != null && sub.reasonLabel !== "";

type SubStatusValues = Pick<
  JobSubStatusRecord,
  "name" | "status" | "reasonRequired" | "reasonLabel" | "checkInAfter" | "billableTime" | "travelling" | "isDefault"
>;

const CHECK_IN_RULES: { value: "generic" | CheckInAfter; label: string; icon?: string }[] = [
  { value: "generic", label: "Same as generic" },
  { value: "in", label: "Checked in", icon: CHECK_IN_ICON.in },
  { value: "out", label: "Checked out", icon: CHECK_IN_ICON.out },
];

/** Add (no `sub`) or edit one sub-status. */
function SubStatusDialog({
  open,
  kind,
  sub,
  genericCheckIn,
  takenNames,
  mobile,
  onClose,
  onSave,
}: {
  open: boolean;
  kind: SubStatusKind;
  sub?: JobSubStatusRecord;
  /** The OTHER sub-statuses' names of this kind — a name must be unique. */
  takenNames: string[];
  mobile: boolean;
  onClose: () => void;
  onSave: (values: SubStatusValues) => void;
  /** What "Same as the generic rule" means for this kind, e.g. "Checked in (Start), Checked in (Resume)". */
  genericCheckIn: string;
}) {
  const [name, setName] = useState("");
  // A NEW sub-status starts with nothing picked (Daniel, 2026-12-03): the
  // hold Type and the check in / out rule must be chosen. Only a status with
  // one parent fills it in, since there is nothing to choose.
  const initialParent = sub?.status ?? (kind === "onHold" ? undefined : SUB_STATUS_PARENTS[kind][0]);
  const initialCheckIn = sub == null ? undefined : (sub.checkInAfter ?? "generic");
  const [parent, setParent] = useState<SubStatusParent | undefined>(initialParent);
  const [reasonRequired, setReasonRequired] = useState(false);
  const [billableTime, setBillableTime] = useState(false);
  const [isDefault, setIsDefault] = useState(false);
  const [travelling, setTravelling] = useState(false);
  const [help, setHelp] = useState("");
  const [checkIn, setCheckIn] = useState<"generic" | CheckInAfter | undefined>(initialCheckIn);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(sub?.name ?? "");
    setParent(initialParent);
    setReasonRequired(sub?.reasonRequired === true);
    setBillableTime(sub?.billableTime === true);
    setIsDefault(sub?.isDefault === true);
    setTravelling(sub?.travelling === true);
    setHelp(sub?.reasonLabel ?? "");
    setCheckIn(initialCheckIn);
    setSubmitted(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, sub, kind]);

  const trimmed = name.trim();
  const nameError =
    trimmed === ""
      ? "Enter name"
      : takenNames.some((taken) => taken.toLowerCase() === trimmed.toLowerCase())
        ? "This status already exists"
        : undefined;
  const typeError = kind === "onHold" && parent == null ? "Choose Type" : undefined;
  const checkInError =
    CHECK_IN_ACTIONS[kind].length > 0 && checkIn == null ? "Choose After this status, the tech is" : undefined;
  const dirty =
    trimmed !== (sub?.name ?? "") ||
    parent !== initialParent ||
    reasonRequired !== (sub?.reasonRequired === true) ||
    billableTime !== (sub?.billableTime === true) ||
    isDefault !== (sub?.isDefault === true) ||
    travelling !== (sub?.travelling === true) ||
    help.trim() !== (sub?.reasonLabel ?? "") ||
    checkIn !== initialCheckIn;

  const save = () => {
    if (nameError != null || typeError != null || checkInError != null || parent == null) {
      setSubmitted(true);
      return;
    }
    onSave({
      name: trimmed,
      status: parent,
      reasonRequired,
      // Completed sub-statuses cannot be billable or travel time (production).
      billableTime: kind === "completed" ? undefined : billableTime,
      // Only a completed sub-status can be the default (production).
      isDefault: kind === "completed" && isDefault ? true : undefined,
      travelling: kind === "active" ? travelling : undefined,
      reasonLabel: help.trim() === "" ? undefined : help.trim(),
      checkInAfter: checkIn === "generic" || checkIn == null ? undefined : checkIn,
    });
    onClose();
  };

  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
        title={sub == null ? "New status" : "Edit status"}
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
              {sub == null ? "Add" : "Save"}
            </Button>
          </PopoverFooter>
        }
      >
        <Input label="Name">
          <TextField
            value={name}
            onChange={(event) => setName(event.target.value)}
            isValid={!(submitted && nameError != null)}
            errorMessage={nameError}
          />
        </Input>
        {kind === "onHold" && (
          <Input label="Type" helpText="Internal holds show a brown badge, external ones a crimson badge">
            <RadioGroup
              orientation="horizontal"
              value={parent ?? ""}
              onChange={(next) => setParent(next as SubStatusParent)}
              isValid={!(submitted && typeError != null)}
              errorMessage={typeError}
            >
              {HOLD_TYPES.map((type) => (
                <RadioItem
                  key={type.value}
                  value={type.value}
                  label={type.label}
                  icon="circle-stop"
                  iconPack="solid"
                  iconColor={type.iconColor}
                />
              ))}
            </RadioGroup>
          </Input>
        )}
        <Input label="Reason help text" labelCondition="optional">
          <TextField value={help} onChange={(event) => setHelp(event.target.value)} />
        </Input>
        {CHECK_IN_ACTIONS[kind].length > 0 && (
        <Input label="After this status, the tech is" helpText="The preselected Check in / out option">
          <RadioGroup
            orientation="horizontal"
            value={checkIn ?? ""}
            onChange={(next) => setCheckIn(next as "generic" | CheckInAfter)}
            isValid={!(submitted && checkInError != null)}
            errorMessage={checkInError}
          >
            {CHECK_IN_RULES.map((rule) => (
              <RadioItem key={rule.value} value={rule.value} label={rule.label} icon={rule.icon} />
            ))}
          </RadioGroup>
        </Input>
        )}
        {/* The General tab's build (Daniel, 2026-12-03): clickable ListItems
            with toggles in one body-only DisplayModule, each row its own
            ItemGroup with the default divider. Billable / travel time only
            where production allows a sub-status to count time. Last in the
            form (Daniel, 2026-12-03). */}
        <DisplayModule
          variant="bodyOnly"
          bodyPadded={false}
          content={
            <div className={styles.moduleStack}>
              <ItemGroup>
                <ListItem
                  isClickable
                  toggle
                  checked={reasonRequired}
                  onCheckedChange={setReasonRequired}
                  variant="titleCaption"
                  title="Reason required"
                  caption="A reason must be collected when transitioning to this sub-status"
                  captionLines="wrap"
                />
              </ItemGroup>
              {/* "Default" (Daniel, 2026-12-03) — production's one default
                  completed sub-status, applied when a job is completed. */}
              {kind === "completed" && (
                <ItemGroup>
                  <ListItem
                    isClickable
                    toggle
                    checked={isDefault}
                    onCheckedChange={setIsDefault}
                    variant="titleCaption"
                    title="Default"
                    caption="Sets automatically when completing a job"
                    captionLines="wrap"
                  />
                </ItemGroup>
              )}
              {kind !== "completed" && (
                <>
                  <ItemGroup divider={kind === "active"}>
                    <ListItem
                      isClickable
                      toggle
                      checked={billableTime}
                      onCheckedChange={setBillableTime}
                      variant="titleCaption"
                      title="Billable time"
                      caption="Time spent in this sub-status is billable"
                      captionLines="wrap"
                    />
                  </ItemGroup>
                  {/* Travel time is for ACTIVE only (production; Daniel, 2026-12-03). */}
                  {kind === "active" && (
                    <ItemGroup>
                      <ListItem
                        isClickable
                        toggle
                        checked={travelling}
                        onCheckedChange={setTravelling}
                        variant="titleCaption"
                        title="Travelling time"
                        caption="Time spent in this sub-status is travel time"
                        captionLines="wrap"
                      />
                    </ItemGroup>
                  )}
                </>
              )}
            </div>
          }
        />
      </Dialog>
    </>
  );
}

/** One kind's list + "Add status", shown under its switch. */
export default function SubStatusList({ kind, mobile }: { kind: SubStatusKind; mobile: boolean }) {
  const { settings, update } = useCompanySettings();
  const all = settings.jobSubStatuses;
  const parents = SUB_STATUS_PARENTS[kind];
  // In the company's own order (Daniel, 2026-12-03: drag to reorder — a demo
  // addition, production has no order and lists A to Z).
  const rows = all.filter((sub) => parents.includes(sub.status));
  const canDrag = rows.length > 1;
  // The sub-status waiting on the delete Prompt (Daniel, 2026-12-03). Kept
  // while the Prompt animates out, so its text does not change.
  const [deleting, setDeletingTarget] = useState<JobSubStatusRecord | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const setDeleting = (target: JobSubStatusRecord) => {
    setDeletingTarget(target);
    setDeleteOpen(true);
  };
  const remove = () => {
    if (deleting == null) return;
    update({ jobSubStatuses: all.filter((s) => s.id !== deleting.id) });
    setDeleteOpen(false);
    toast({ type: "success", title: "Sub-status deleted" });
  };
  // Moves a row within this status; the other statuses keep their places.
  const reorder = (from: number, to: number) => {
    const next = [...rows];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    let k = 0;
    update({ jobSubStatuses: all.map((sub) => (parents.includes(sub.status) ? next[k++] : sub)) });
  };
  // The dialog's target: null = adding, a sub-status = editing it. Kept after
  // the dialog closes, so its title does not flip to "New status" while it
  // animates out.
  const [open, setOpen] = useState(false);
  const [editing, setEditingTarget] = useState<JobSubStatusRecord | null>(null);
  const setEditing = (target: JobSubStatusRecord | null) => {
    setEditingTarget(target);
    setOpen(true);
  };

  const save = (values: SubStatusValues) => {
    // One default at most (production): a new default takes it from the old one.
    const others = values.isDefault === true ? all.map((sub) => (sub.isDefault === true ? { ...sub, isDefault: undefined } : sub)) : all;
    if (editing == null) {
      const id = `sub-${Date.now().toString(36)}`;
      update({ jobSubStatuses: [...others, { id, ...values }] });
    } else {
      update({ jobSubStatuses: others.map((sub) => (sub.id === editing.id ? { id: sub.id, ...values } : sub)) });
    }
  };

  // While the switch is on, the dialogs need something to offer.
  // Production keeps at least one on active / paused / on hold; Completed
  // may have none.
  const lastOne = kind !== "completed" && rows.length <= 1;

  return (
    <>
      {/* The "Sub-statuses" module (Daniel, 2026-12-03): the warranties
          module's build — title, a plus IconButton in the header (it replaced
          the "Add status" Button), one ItemGroup of rows, EmptyState at zero. */}
      <DisplayModule
        title="Sub-statuses"
        slotRight={
          <HoverTooltip text="Add sub-status">
            <IconButton icon="plus" variant="ghost" size="md" aria-label="Add sub-status" onClick={() => setEditing(null)} />
          </HoverTooltip>
        }
        // The ItemGroup and the EmptyState bring their own padding.
        bodyPadded={false}
        content={
          rows.length === 0 ? (
            <EmptyState caption="No sub-statuses" />
          ) : (
            <ItemGroup onReorder={canDrag ? reorder : undefined}>
              {rows.map((sub) => (
                <ListItem
                  key={sub.id}
                  // One sub-status has nothing to reorder against.
                  {...(canDrag ? ({ isDraggable: true } as const) : ({ isDraggable: false } as const))}
                  variant="titleCaption"
                  title={sub.name}
                  caption={joinWithSeparator(
                    kind === "onHold" ? holdTypeLabel(sub.status) : undefined,
                    sub.isDefault === true ? "Default" : undefined,
                    sub.reasonRequired === true ? "Reason required" : "Reason optional",
                    hasHelp(sub) ? "Own help text" : "Generic help text",
                    sub.checkInAfter != null ? checkInLabel(sub.checkInAfter) : undefined,
                  )}
                  isClickable
                  onClick={() => setEditing(sub)}
                  slotRight={
                    <HoverTooltip text={lastOne ? "Keep at least one status" : "Remove"}>
                      <IconButton
                        icon="xmark"
                        variant="muted"
                        size="md"
                        aria-label={`Remove ${sub.name}`}
                        isDisabled={lastOne}
                        onClick={() => setDeleting(sub)}
                      />
                    </HoverTooltip>
                  }
                />
              ))}
            </ItemGroup>
          )
        }
      />
      <Prompt
        open={deleteOpen}
        title="Delete sub-status?"
        body={`${deleting?.name ?? "This sub-status"} will be deleted. This cannot be undone.`}
        actionLabel="Delete"
        actionVariant="danger"
        actionIcon="trash-can"
        onAction={remove}
        onCancel={() => setDeleteOpen(false)}
        breakpoint={mobile ? "mobile" : "desktop"}
      />
      <SubStatusDialog
        open={open}
        kind={kind}
        sub={editing ?? undefined}
        genericCheckIn={CHECK_IN_ACTIONS[kind]
          .map(({ action, label }) => {
            const rule = checkInLabel(settings.checkInAfter[action]);
            return CHECK_IN_ACTIONS[kind].length > 1 ? `${rule} (${label})` : rule;
          })
          .join(", ")}
        takenNames={rows.filter((sub) => sub.id !== editing?.id).map((sub) => sub.name)}
        mobile={mobile}
        onClose={() => setOpen(false)}
        onSave={save}
      />
    </>
  );
}
