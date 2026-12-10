import { MouseEvent, useState } from "react";

import Avatar from "../../../components/Avatar/Avatar";
import Button from "../../../components/Button/Button";
import Dialog from "../../../components/Dialog/Dialog";
import DisplayModule from "../../../components/DisplayModule/DisplayModule";
import EmptyState from "../../../components/EmptyState/EmptyState";
import SelectField from "../../../components/Fields/SelectField/SelectField";
import TextField from "../../../components/Fields/TextField/TextField";
import FormModule from "../../../components/FormModule/FormModule";
import GroupLabel from "../../../components/GroupLabel/GroupLabel";
import { Icon } from "../../../components/Icon/Icon";
import IconButton from "../../../components/IconButton/IconButton";
import ItemGroup from "../../../components/ItemGroup/ItemGroup";
import ListItem from "../../../components/ListItem/ListItem";
import Menu from "../../../components/Menu/Menu";
import MenuItem from "../../../components/Menu/MenuItem";
import MenuItemGroup from "../../../components/Menu/MenuItemGroup";
import PopoverFooter from "../../../components/Popover/PopoverFooter";
import { toast } from "../../../components/Toast/Toaster";
import HoverTooltip from "../../../components/Tooltip/HoverTooltip";
import { JOB_FORMS } from "../../../data/db";
import { useAnchoredMenu } from "../../shared/anchoredMenu";
import FormsSelectList from "../../shared/FormsSelectList";
import { useSelectPopover } from "../../shared/selectPopover";

import { FormPick, FormsModuleProps, FormVisibility } from "./FormsModule.types";
import styles from "./FormsModule.module.scss";

// The "Forms" module of the "New Job" form (Figma 23837-19027) — the Job
// Details prototype's forms functionality (Daniel, 2026-09-08): the picks
// live in Public / Private groups (both always shown once a form is added),
// rows carry a ⋯ menu (Preview · Rename · Duplicate · Make public/private ·
// Remove) plus a direct ×. Required forms sit on top of their group —
// "Required by service" first, then "Required by equipment", each A→Z — and
// can be neither removed nor dragged. The rest drag-reorder; a new form lands
// in its A→Z place among them, and the user's drag order is kept after that
// (Daniel, 2026-12-05). The ADD list is the shared FormsSelectList (inline on
// desktop, drawer on mobile); new forms land in Public. The row click /
// Preview would open the read-only form preview — out of scope, so both are
// no-ops (flagged).

const formAvatar = <Avatar shape="square" content="icon" icon="clipboard-list-check" size="xl" />;

const nameOf = (pick: FormPick) => pick.customName ?? JOB_FORMS.find((row) => row.id === pick.formId)?.name ?? pick.formId;

const byName = (a: FormPick, b: FormPick) => nameOf(a).localeCompare(nameOf(b));

/** A group in display order: required on top (service, then equipment, each
 *  A→Z), then the movable forms in their stored (user) order. */
const groupOrder = (picks: FormPick[]) => [
  ...picks.filter((pick) => pick.requiredBy === "service").sort(byName),
  ...picks.filter((pick) => pick.requiredFor != null && pick.requiredBy !== "service").sort(byName),
  ...picks.filter((pick) => pick.requiredFor == null),
];

/** Puts one new pick into the movable list at its A→Z place — before the
 *  first form whose name comes after it — so a list nobody dragged stays A→Z. */
const insertByName = (movable: FormPick[], pick: FormPick) => {
  const index = movable.findIndex((row) => nameOf(row).localeCompare(nameOf(pick)) > 0);
  return index === -1 ? [...movable, pick] : [...movable.slice(0, index), pick, ...movable.slice(index)];
};

// ---- one row (wrapper over ListItem + its menu; must forward the drag
// clone props — the FormRow lesson) ------------------------------------------

const FormRow = ({
  pick,
  mobile,
  draggable = false,
  isDragging,
  disabled,
  onRename,
  onDuplicate,
  onToggleVisibility,
  onRemove,
}: {
  pick: FormPick;
  mobile: boolean;
  draggable?: boolean;
  isDragging?: boolean;
  disabled?: boolean;
  onRename: () => void;
  onDuplicate: () => void;
  onToggleVisibility: () => void;
  onRemove: () => void;
}) => {
  const menu = useAnchoredMenu(!mobile);
  const isPrivate = pick.visibility === "private";
  // Required forms stay on top — never draggable.
  const dragProps =
    draggable && pick.requiredFor == null ? ({ isDraggable: true, isDragging } as const) : ({ isDraggable: false } as const);

  const item = (label: string, icon: string, onClick: () => void, caption?: string) => (
    <MenuItem
      label={label}
      caption={caption}
      slotLeft={<Icon icon={icon} container="square" />}
      onClick={() => {
        menu.close();
        onClick();
      }}
    />
  );

  const menuBody = (
    <>
      <MenuItemGroup>
        {item("Preview", "eye", () => {})}
        {item("Rename", "text-size", onRename)}
        {item("Duplicate", "clone", onDuplicate)}
        {isPrivate
          ? item("Make public", "globe", onToggleVisibility, "Visible to your client")
          : item("Make private", "lock", onToggleVisibility, "Visible to team members only")}
      </MenuItemGroup>
      {pick.requiredFor == null && <MenuItemGroup>{item("Remove", "xmark", onRemove)}</MenuItemGroup>}
    </>
  );

  const slotRight = (
    <>
      <IconButton
        icon="ellipsis"
        variant="ghost"
        size="md"
        aria-label={`${nameOf(pick)} actions`}
        isPressed={menu.open}
        noDebounce
        onClick={menu.onActions}
      />
      {pick.requiredFor == null && (
        <HoverTooltip text="Remove">
          <IconButton icon="xmark" variant="muted" size="md" aria-label={`Remove ${nameOf(pick)}`} onClick={onRemove} />
        </HoverTooltip>
      )}
    </>
  );

  const shared = { avatar: formAvatar, disabled, ...dragProps, slotRight, isClickable: true as const, onClick: () => {} };

  return (
    <>
      {pick.requiredFor != null ? (
        <ListItem variant="titleCaption" title={nameOf(pick)} caption={`Required by "${pick.requiredFor}"`} {...shared} />
      ) : (
        <ListItem variant="title" title={nameOf(pick)} {...shared} />
      )}
      {mobile ? (
        <Menu open={menu.open} onClose={menu.close} breakpoint="mobile">
          {menuBody}
        </Menu>
      ) : (
        menu.pos != null && (
          <div ref={menu.cardRef} className={styles.anchoredMenu} style={{ top: menu.pos.top, left: menu.pos.left, right: menu.pos.right }}>
            <Menu open={menu.open} onClose={menu.close} breakpoint="desktop">
              {menuBody}
            </Menu>
          </div>
        )
      )}
    </>
  );
};

// ---- rename dialog (the Job Details pattern) --------------------------------

const RenameForm = ({
  open,
  initial,
  onClose,
  onRename,
  mobile,
}: {
  open: boolean;
  initial: string;
  onClose: () => void;
  onRename: (name: string) => void;
  mobile: boolean;
}) => {
  const [name, setName] = useState(initial);
  const [showError, setShowError] = useState(false);
  const submit = () => {
    if (name.trim() === "") {
      setShowError(true);
      return;
    }
    onRename(name.trim());
    toast({ type: "success", title: "The form renamed" });
    onClose();
  };
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Form name"
      breakpoint={mobile ? "mobile" : "desktop"}
      confirmOnDismiss={name !== initial}
      footer={
        <PopoverFooter
          leadingButton={
            <Button size="lg" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
          }
        >
          <Button size="lg" variant="solid" onClick={submit}>
            Rename
          </Button>
        </PopoverFooter>
      }
    >
      <TextField
        value={name}
        onChange={(event) => {
          setName(event.target.value);
          setShowError(false);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") submit();
        }}
        isValid={!(showError && name.trim() === "")}
        errorMessage="Enter Name"
      />
    </Dialog>
  );
};

// ---- the module -------------------------------------------------------------

export default function FormsModule({ value, onChange, mobile }: FormsModuleProps) {
  const pop = useSelectPopover(mobile);
  const [renameTarget, setRenameTarget] = useState<FormPick | null>(null);

  const publicPicks = groupOrder(value.filter((pick) => pick.visibility === "public"));
  const privatePicks = groupOrder(value.filter((pick) => pick.visibility === "private"));

  // New forms join Public, each at its A→Z place among the movable forms.
  const addForms = (formIds: string[]) => {
    const stamp = Date.now();
    const required = publicPicks.filter((pick) => pick.requiredFor != null);
    let movable = publicPicks.filter((pick) => pick.requiredFor == null);
    formIds.forEach((formId, index) => {
      movable = insertByName(movable, { key: `${formId}-${stamp}-${index}`, formId, visibility: "public" });
    });
    onChange([...required, ...movable, ...privatePicks]);
  };

  const duplicate = (pick: FormPick) => {
    const index = value.findIndex((row) => row.key === pick.key);
    const copy: FormPick = { key: `${pick.formId}-${Date.now()}`, formId: pick.formId, visibility: pick.visibility, customName: pick.customName };
    onChange([...value.slice(0, index + 1), copy, ...value.slice(index + 1)]);
    toast({ type: "success", variant: "detailed", title: "The form is duplicated", caption: nameOf(pick) });
  };

  const toggleVisibility = (pick: FormPick) => {
    const toPrivate = pick.visibility === "public";
    onChange(value.map((row) => (row.key === pick.key ? { ...row, visibility: toPrivate ? "private" : "public" } : row)));
    toast({
      type: "success",
      variant: "detailed",
      title: toPrivate ? "The form is now private" : "The form is now public",
      caption: nameOf(pick),
    });
  };

  const rename = (pick: FormPick, name: string) =>
    onChange(value.map((row) => (row.key === pick.key ? { ...row, customName: name } : row)));

  const remove = (pick: FormPick) => onChange(value.filter((row) => row.key !== pick.key));

  // Reorder within ONE visibility group (indexes are the group's display
  // order). Required forms stay on top: a drop above them lands right below.
  const reorderGroup = (visibility: FormVisibility) => (from: number, to: number) => {
    const group = visibility === "public" ? publicPicks : privatePicks;
    const fixed = group.filter((pick) => pick.requiredFor != null).length;
    if (from < fixed) return;
    const moved = [...group];
    const [row] = moved.splice(from, 1);
    moved.splice(Math.max(fixed, to), 0, row);
    onChange(visibility === "public" ? [...moved, ...privatePicks] : [...publicPicks, ...moved]);
  };

  // Both groups always show once the module does — an empty one reads "No
  // public forms" / "No private forms" (Daniel, 2026-12-05). Drag needs more
  // than one MOVABLE form in the group.
  const group = (visibility: FormVisibility, picks: FormPick[], last: boolean) => {
    const canDrag = picks.filter((pick) => pick.requiredFor == null).length > 1;
    return (
      <ItemGroup
        divider={!last}
        onReorder={canDrag ? reorderGroup(visibility) : undefined}
        label={
          <GroupLabel
            variant="primary"
            slotLeft={<Icon icon={visibility === "public" ? "globe" : "lock"} size={14} />}
            label={visibility === "public" ? "Public" : "Private"}
          />
        }
      >
        {picks.length === 0 && (
          <EmptyState caption={visibility === "public" ? "No public forms" : "No private forms"} />
        )}
        {picks.map((pick) => (
          <FormRow
            key={pick.key}
            pick={pick}
            mobile={mobile}
            draggable={canDrag}
            onRename={() => setRenameTarget(pick)}
            onDuplicate={() => duplicate(pick)}
            onToggleVisibility={() => toggleVisibility(pick)}
            onRemove={() => remove(pick)}
          />
        ))}
      </ItemGroup>
    );
  };

  return (
    <>
      <FormModule
        title="Forms"
        titleCondition="optional"
        caption="Forms the tech needs to fill out when completing the job"
      >
        <div className={styles.stack}>
          <SelectField
            multiSelect
            count={value.length}
            value={value.length === 1 ? nameOf(value[0]) : undefined}
            multiSelectLabel="Forms selected"
            onClearSelection={() => onChange(value.filter((pick) => pick.requiredFor != null))}
            open={pop.open}
            onClick={(event: MouseEvent<HTMLDivElement>) => pop.toggle(event.currentTarget)}
          />
          {value.length > 0 && (
            <DisplayModule
              variant="bodyOnly"
              bodyPadded={false}
              content={
                <div>
                  {group("public", publicPicks, false)}
                  {group("private", privatePicks, true)}
                </div>
              }
            />
          )}
        </div>
      </FormModule>

      <FormsSelectList
        presentation={{ kind: "popover", pop }}
        mobile={mobile}
        onAdd={(forms) => addForms(forms.map((form) => form.id))}
      />

      {renameTarget != null && (
        <RenameForm
          key={renameTarget.key}
          open
          initial={nameOf(renameTarget)}
          onClose={() => setRenameTarget(null)}
          onRename={(name) => rename(renameTarget, name)}
          mobile={mobile}
        />
      )}
    </>
  );
}
