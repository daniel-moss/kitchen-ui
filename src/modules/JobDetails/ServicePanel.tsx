import { useState } from "react";

import Counter from "../../components/Counter/Counter";
import DisplayModule from "../../components/DisplayModule/DisplayModule";
import EmptyState from "../../components/EmptyState/EmptyState";
import { Icon } from "../../components/Icon/Icon";
import IconButton from "../../components/IconButton/IconButton";
import LinkButton from "../../components/LinkButton/LinkButton";
import ListItem from "../../components/ListItem/ListItem";
import ListItemSlotIcon from "../../components/ListItem/ListItemSlotIcon";
import ItemGroup from "../../components/ItemGroup/ItemGroup";
import Menu from "../../components/Menu/Menu";
import MenuItem from "../../components/Menu/MenuItem";
import MenuItemGroup from "../../components/Menu/MenuItemGroup";
import DrawerHeader from "../../components/Popover/DrawerHeader";
import PopoverHeaderContent from "../../components/Popover/PopoverHeaderContent";
import PopoverHeaderText from "../../components/Popover/PopoverHeaderText";
import { toast } from "../../components/Toast/Toaster";
import HoverTooltip from "../../components/Tooltip/HoverTooltip";
import ValueDisplay from "../../components/ValueDisplay/ValueDisplay";
import ValueDisplayGroup from "../../components/ValueDisplay/ValueDisplayGroup";
import EquipmentPanel from "../EquipmentPanel/EquipmentPanel";
import { NewEquipment } from "../NewEquipmentForm/NewEquipmentForm.types";
import { EQUIPMENT_LABELS, Equipment as EquipmentRecord, equipmentById, jobById } from "../../data/db";
import { useCurrentJobId } from "./currentJob";
import { Equipment, EquipmentAvatar, equipmentCaptionText, equipmentIncomplete, equipmentLabel, equipmentTitle } from "./equipment";
import EquipmentForm, { EquipmentFormValues } from "./EquipmentForm";
import FilesModule, { FilesLog } from "./FilesModule";
import { jobTypeIcon, jobTypeLabel, useJobWalk } from "./jobWalk";
import ServiceForm, { PRIORITIES, ServiceValues } from "./ServiceForm";
import { noop, slot, useAnchoredMenu } from "./shared";

import styles from "./ServicePanel.module.scss";

// One equipment row: a clickable row that opens the "Equipment" side panel,
// with an ELLIPSIS context menu in its right slot (node 21760-41273 desktop /
// 21760-41511 mobile). Preview does the same thing the row click does; Remove
// takes the piece off the job.
//
// The menu came BACK on 2026-09-28. It had been dropped on 2026-08-03 because
// "Preview/Remove would conflict with the edit form, the only place equipment
// is added or removed" — the updated design settles that the other way: the
// form ADDS (its header button is a plus), and a row removes itself.
//
// NEITHER item is danger (`isDanger=false` on both nodes): removing a piece
// from a job does not delete the equipment, it only unlinks it.
const EquipmentRow = ({
  equipment,
  mobile,
  onOpen,
  onRemove,
  isPublicView = false,
}: {
  equipment: Equipment;
  mobile: boolean;
  onOpen: () => void;
  onRemove: () => void;
  /** Public view: no menu — the row ends with a chevron and only opens the panel. */
  isPublicView?: boolean;
}) => {
  const menu = useAnchoredMenu(!mobile);

  const menuBody = (
    <>
      <MenuItemGroup>
        <MenuItem
          label="Preview"
          slotLeft={slot("eye")}
          onClick={() => {
            menu.close();
            onOpen();
          }}
        />
      </MenuItemGroup>
      <MenuItemGroup>
        <MenuItem
          label="Remove"
          slotLeft={slot("xmark")}
          onClick={() => {
            menu.close();
            onRemove();
          }}
        />
      </MenuItemGroup>
    </>
  );

  if (isPublicView) {
    return (
      <ListItem
        variant="titleCaption"
        title={equipmentTitle(equipment)}
        caption={equipmentCaptionText(equipment)}
        avatar={<EquipmentAvatar equipment={equipment} />}
        isClickable
        onClick={onOpen}
        slotRight={<ListItemSlotIcon icon="angle-right" />}
      />
    );
  }

  return (
    <>
      <ListItem
        variant="titleCaption"
        title={equipmentTitle(equipment)}
        caption={equipmentCaptionText(equipment)}
        avatar={<EquipmentAvatar equipment={equipment} />}
        isClickable
        onClick={onOpen}
        slotRight={
          <IconButton
            icon="ellipsis"
            variant="ghost"
            size="md"
            aria-label="More actions"
            isPressed={menu.open}
            noDebounce
            onClick={menu.onActions}
          />
        }
      />
      {mobile ? (
        <Menu
          open={menu.open}
          onClose={menu.close}
          // Drag handle + the piece's "Name · Manufacturer" as a plain title —
          // no avatar, no serial/model caption (node 21760-41511, 2026-10-26).
          drawerHeader={
            <DrawerHeader>
              <PopoverHeaderContent>
                <PopoverHeaderText variant="title" title={equipmentLabel(equipment)} />
              </PopoverHeaderContent>
            </DrawerHeader>
          }
          breakpoint="mobile"
        >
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

/**
 * The side panel reads a DATABASE equipment row. A piece created inside this
 * page (the New-equipment form) has no database row, so its values are mapped
 * onto the same shape — it still belongs to this job's location.
 */
export const recordFor = (equipment: Equipment, locationId: string): EquipmentRecord =>
  equipmentById(equipment.id) ?? {
    id: equipment.id,
    locationId,
    displayName: equipment.name,
    category: (equipment.category ?? "Other") as EquipmentRecord["category"],
    type: equipment.type === "" ? undefined : equipment.type,
    manufacturer: equipment.manufacturer === "" ? undefined : equipment.manufacturer,
    modelNumber: equipment.model === "" ? undefined : equipment.model,
    serialNumber: equipment.serial === "" ? undefined : equipment.serial,
    physicalLocation: equipment.area === "" ? undefined : equipment.area,
    installationDate: equipment.installDate,
    ownership: (equipment.ownership === "" || equipment.ownership == null ? "Unknown" : equipment.ownership) as EquipmentRecord["ownership"],
    labelIds: [],
    notes: equipment.notes === "" ? undefined : equipment.notes,
    // Created this session — the database stamp is "now".
    createdAt: new Date().toISOString(),
  };

// ---- the panel --------------------------------------------------------------

// The "Service" tab content (Figma node 23823-24622): Service value group (edit
// via the pencil → ServiceForm), Equipment list (edit via the pencil →
// EquipmentForm), and Files (Public / Private, drag-reorderable).
export default function ServicePanel({
  mobile = false,
  serviceValues,
  onServiceChange,
  equipmentIds,
  isEquipmentRequired,
  onEquipmentSave,
  equipmentPool,
  onCreateEquipment,
  locationName,
  serviceLocked = false,
  isPublicView = false,
  readOnly = false,
  filesReadOnly = readOnly,
  onOpenJob,
  onFilesLog,
  hasInventoryProducts = false,
  typeLockChild,
}: {
  /** The Files module's changes, for the activity log. */
  onFilesLog?: (log: FilesLog) => void;
  mobile?: boolean;
  serviceValues: ServiceValues;
  onServiceChange: (next: ServiceValues) => void;
  /** The job's equipment (ids into the pool) — owned by useJobShell. */
  equipmentIds: string[];
  /** "Make equipment required" — owned by useJobShell; the module's "Required" tag. */
  isEquipmentRequired: boolean;
  /** Commits the Equipment form: the job's equipment ids + the required flag. */
  onEquipmentSave: (next: EquipmentFormValues) => void;
  /** The location's equipment — owned by useJobShell (the New-equipment form
   *  appends to it). */
  equipmentPool: Equipment[];
  /** Creates a piece in the location's pool and returns it; the Equipment form
   *  ticks it in its draft. */
  onCreateEquipment: (equipment: NewEquipment) => Equipment;
  /** The job's service location — the New-equipment form's header caption
   *  (equipment belongs to a location). */
  locationName: string;
  /** Hides the Service module's edit pencil (Concept 8 tech view — only the
   *  office edits). Equipment and Files stay editable. Default false. */
  serviceLocked?: boolean;
  /**
   * The job's PUBLIC view (Figma 26990-59021 / 59026 / 59038): nothing edits;
   * the Service module drops "Priority" and "Tech instructions"; Equipment and
   * Files show only when they hold something, Equipment rows open the
   * Equipment side panel's public view and Files is the shared module's public
   * mode. Default false.
   */
  isPublicView?: boolean;
  /**
   * Finalized / Cancelled job: every module is shown in full, but nothing can
   * be edited, added or removed — no pencils or plus buttons, Equipment rows
   * lose their menu, Files lose upload / visibility / delete. Default false.
   */
  readOnly?: boolean;
  /** The Files module's own read-only — it stays editable on a Finalized job. Default `readOnly`. */
  filesReadOnly?: boolean;
  /** Opens the recalled job — the "Recall to" link navigates to it, same tab. */
  onOpenJob?: (id: string) => void;
  /**
   * The job's charges include a product tracked in inventory. The job walk
   * edit form warns under Type that changing it adjusts stock (Figma
   * 30901-56160). Default false.
   */
  hasInventoryProducts?: boolean;
  /**
   * The job's first child (an invoice or estimate, drafts included, or a
   * recall) — the job walk edit form locks Type while one exists.
   */
  typeLockChild?: { kind: "estimate" | "invoice" | "recall"; id?: string };
}) {
  // TEMPORARY job walk version (Figma 30898-52391): Service · Job walk · Recall.
  const withJobWalk = useJobWalk() != null;
  const [serviceOpen, setServiceOpen] = useState(false);
  const [equipmentOpen, setEquipmentOpen] = useState(false);
  // The piece the side panel shows, and whether it is open — kept SEPARATE on
  // purpose: dropping the record on close would unmount the panel in the same
  // commit and its slide-out would never play. The record stays until the next
  // row is opened (Daniel, 2026-09-28).
  const [previewed, setPreviewed] = useState<EquipmentRecord | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const openPanel = (record: EquipmentRecord) => {
    setPreviewed(record);
    setPanelOpen(true);
  };
  const jobId = useCurrentJobId();
  const service = serviceValues;
  const priorityMeta = PRIORITIES.find((p) => p.value === service.priority);

  const jobEquipment = equipmentPool.filter((e) => equipmentIds.includes(e.id));
  // "If at least one piece of equipment is missing key details, we show a
  // banner" (the Warning frame's annotation, node 24749-140737).
  // Never in the public view — the client cannot fix the details.
  const equipmentWarning = !isPublicView && jobEquipment.some(equipmentIncomplete);

  // A row's "Remove" — the piece leaves the JOB, it is not deleted. It goes
  // through the same commit the form uses, so it lands in the activity log
  // once; the toast is the row's own (node 21760-41248). Its caption is the
  // piece's name + manufacturer, joined by the shared separator (the node
  // still draws the retired "・").
  const removeEquipment = (equipment: Equipment) => {
    onEquipmentSave({ equipmentIds: equipmentIds.filter((id) => id !== equipment.id), isEquipmentRequired });
    toast({ type: "success", variant: "detailed", title: "Equipment removed", caption: equipmentLabel(equipment) });
  };

  return (
    <div className={styles.panel}>
      {/* Service — editable via the pencil (opens ServiceForm). */}
      <DisplayModule
        title="Service"
        slotRight={
          serviceLocked || isPublicView || readOnly ? undefined : (
            <HoverTooltip text="Edit">
              <IconButton icon="pen" variant="ghost" size="md" aria-label="Edit service" onClick={() => setServiceOpen(true)} />
            </HoverTooltip>
          )
        }
        content={
          <ValueDisplayGroup>
            <ValueDisplay
              label="Type"
              // "" → "No Type" (a draft may have none — Figma 21758-59706).
              value={jobTypeLabel(service.type, withJobWalk)}
              // Same icons as the edit form's Type cards.
              slotLeft={
                service.type === "" ? undefined :
                <Icon
                  icon={jobTypeIcon(service.type, withJobWalk)}
                  pack="regular"
                  size={14}
                  container="square"
                />
              }
            />
            {/* Only when there IS a job to recall to — an empty "No Recall to"
                row says nothing (Daniel, 2026-09-28). */}
            {service.type === "recall" && service.recallTo != null && (
              <ValueDisplay
                label="Recall to"
                kind="linkButton"
                link={
                  <LinkButton rightIcon="arrow-up-right" onClick={() => onOpenJob?.(service.recallTo as string)}>
                    {service.recallTo}
                  </LinkButton>
                }
              />
            )}
            <ValueDisplay label="Service" value={service.service} />
            {!isPublicView && (
            <ValueDisplay
              label="Priority"
              value={service.priority}
              // "" → "No Priority" (a draft's empty state), with no icon.
              slotLeft={
                service.priority === "" ? undefined :
                <span style={priorityMeta?.color != null ? { color: priorityMeta.color, display: "inline-flex" } : { display: "inline-flex" }}>
                  <Icon icon={priorityMeta?.icon ?? "hyphen"} pack={priorityMeta?.pack ?? "regular"} size={14} container="square" />
                </span>
              }
            />
            )}
            <ValueDisplay label="Reason for call" orientation="vertical" value={service.reason} />
            {!isPublicView && <ValueDisplay label="Tech instructions" orientation="vertical" value={service.tech} />}
          </ValueDisplayGroup>
        }
      />
      <ServiceForm open={serviceOpen} onClose={() => setServiceOpen(false)} initial={service} onSave={onServiceChange} mobile={mobile} withJobWalk={withJobWalk} hasInventoryProducts={hasInventoryProducts} typeLockChild={typeLockChild} />

      {/* Equipment (Figma 21760-11304, "Next Update" 2026-10-26) — a row per
          job equipment; empty → caption-only "No equipment", no Counter.

          The header button is a PEN ("Edit" — opens the Dialog): the edit form
          is the shared EquipmentPicker in a Dialog, the same content as the
          New Job form's module. The "Required" tag on the right of the title
          shows only while "Make equipment required" is on.

          A piece missing any of manufacturer / model / serial turns the module
          into its WARNING state: ring + banner "Key details are missing". The
          rows show the amber avatar and the "No Manufacturer" placeholders. */}
      {(!isPublicView || jobEquipment.length > 0) && (
      <DisplayModule
        title="Equipment"
        titleSlotRight={jobEquipment.length > 0 ? <Counter value={jobEquipment.length} /> : undefined}
        tag={isEquipmentRequired && !isPublicView ? "Required" : undefined}
        status={equipmentWarning ? "warning" : "none"}
        banner={equipmentWarning ? { children: "Key details are missing" } : undefined}
        slotRight={
          isPublicView || readOnly ? undefined : (
            <IconButton icon="pen" variant="ghost" size="md" aria-label="Edit equipment" onClick={() => setEquipmentOpen(true)} />
          )
        }
        content={
          jobEquipment.length > 0 ? (
            <div className={styles.listBody}>
              <ItemGroup>
                {jobEquipment.map((e) => (
                  <EquipmentRow
                    key={e.id}
                    equipment={e}
                    mobile={mobile}
                    onOpen={() => openPanel(recordFor(e, jobById(jobId)?.locationId ?? ""))}
                    onRemove={() => removeEquipment(e)}
                    // Read-only rows take the public row's shape: no menu, a
                    // chevron, and a tap still opens the side panel.
                    isPublicView={isPublicView || readOnly}
                  />
                ))}
              </ItemGroup>
            </div>
          ) : (
            // The node's module body has NO padding of its own — EmptyState's
            // 32px is the whole padding.
            <div className={styles.emptyBody}>
              <EmptyState caption="No equipment" />
            </div>
          )
        }
      />
      )}

      {/* The row's side panel. The equipment record is local state, so the
          panel's own edit forms show their result while it is open; writing
          back into the JOB's equipment list is the next step (flagged). */}
      {previewed != null && (
        <EquipmentPanel
          open={panelOpen}
          onClose={() => setPanelOpen(false)}
          equipment={previewed}
          breakpoint={mobile ? "mobile" : "desktop"}
          isPublicView={isPublicView}
          onSaveDetails={(edits) => setPreviewed((prev) => (prev == null ? prev : { ...prev, ...edits }))}
          onSaveLabels={(labels) =>
            setPreviewed((prev) =>
              prev == null ? prev : { ...prev, labelIds: EQUIPMENT_LABELS.filter((label) => labels.includes(label.name)).map((label) => label.id) },
            )
          }
          onSaveNotes={(notes) => setPreviewed((prev) => (prev == null ? prev : { ...prev, notes: notes === "" ? undefined : notes }))}
        />
      )}

      <EquipmentForm
        open={equipmentOpen}
        onClose={() => setEquipmentOpen(false)}
        initial={{ equipmentIds, isEquipmentRequired }}
        equipmentPool={equipmentPool}
        onSave={onEquipmentSave}
        onCreateEquipment={onCreateEquipment}
        locationName={locationName}
        mobile={mobile}
      />

      {/* Files — list/cards toggle, Public/Private groups, per-file menus,
          empty states, and the file-limit banner (Figma "Files" doc). */}
      <FilesModule mobile={mobile} isPublicView={isPublicView} readOnly={filesReadOnly} onLog={onFilesLog} />
    </div>
  );
}
