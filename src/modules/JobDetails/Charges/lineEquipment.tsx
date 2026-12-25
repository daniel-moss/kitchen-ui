import { createContext, ReactNode, useContext, useSyncExternalStore } from "react";

import { equipmentById, equipmentOf, isEquipmentAttributionOpen, locationById } from "../../../data/db";
import type { Equipment as EquipmentRecord, Job } from "../../../data/db";
import { NewEquipment } from "../../NewEquipmentForm/NewEquipmentForm.types";
import { Equipment, toEquipment } from "../../shared/equipmentRow";

// The equipment a line item can be ATTRIBUTED to.
//
// Job Details keeps the job's equipment LIVE (the Service tab's Equipment
// module adds and removes pieces), so it hands that list to the Charges
// segment, together with the location's whole pool, a way to create a piece
// from the "Equipment attribution" list's "Add equipment" action (Figma
// 29380-43809) and a way to add a piece to the job. The line forms and the
// open rows read it from here instead of the database.
//
// Which pieces the list offers is the company's "Open equipment attribution"
// (production `feature_open_equipment_attribution_enabled`, Figma "Pricebook ·
// Next" 3434-36823, 2026-12-24):
// - ON: every piece at the job's service location, plus "Add equipment". A
//   piece that is not on the job yet JOINS the job when the line is saved.
// - OFF (and for a viewer with Equipment List below Restricted): only the
//   job's equipment, no create, and the field is hidden when the job has none.
//
// Outside Job Details (a story of its own, the Hold-job flow) nothing provides
// it, so the equipment comes from the database, there is no "Add equipment"
// and nothing can join the job.

export interface LineEquipment {
  /** The job's equipment. */
  equipment: Equipment[];
  /**
   * Every piece at the job's service location, the job's own included — the
   * list when the attribution is open. Unset → the location's equipment in
   * the database.
   */
  locationEquipment?: Equipment[];
  /**
   * Creates a piece at the location and returns it so the list can select it.
   * It joins the job only when the line is saved. Unset → no "Add equipment".
   */
  onCreate?: (values: NewEquipment) => Equipment;
  /** Adds a piece of the location to the job — a saved line names it. Unset → nothing joins. */
  onAttach?: (id: string) => void;
  /**
   * A piece was edited from the attribution card's side panel — the page
   * updates its own rows (the Service tab's Equipment list). Unset → only the
   * line forms see the edit.
   */
  onEdit?: (row: Equipment) => void;
  /** The job's location — the New-equipment form's header caption. */
  locationLabel: string;
}

const LineEquipmentContext = createContext<LineEquipment | null>(null);

export function LineEquipmentProvider({ value, children }: { value: LineEquipment; children: ReactNode }) {
  return <LineEquipmentContext.Provider value={value}>{children}</LineEquipmentContext.Provider>;
}

/** The job's equipment as the database has it — no create action. */
function databaseEquipment(job: Job): LineEquipment {
  return {
    equipment: (job.equipmentIds ?? [])
      .map((id) => equipmentById(id))
      .filter((row): row is NonNullable<typeof row> => row != null)
      .map(toEquipment),
    locationLabel: locationById(job.locationId)?.name ?? "",
  };
}

const byName = (rows: Equipment[]) => [...rows].sort((a, b) => a.name.localeCompare(b.name));

export interface LineEquipmentState extends LineEquipment {
  locationEquipment: Equipment[];
  /** The attribution is open (setting ON and the viewer may list equipment). */
  isOpen: boolean;
  /** What the "Equipment attribution" list offers, A → Z. */
  options: Equipment[];
  /** The piece is already on the job. */
  isOnJob: (id: string) => boolean;
  /** Adds the piece to the job when it is not on it yet and the attribution is open. */
  attach: (id: string | undefined) => void;
  /** Finds a piece by id — on the job or anywhere at the location. */
  find: (id: string | undefined) => Equipment | undefined;
}

/** The equipment a line of `job` can be attributed to, and how to add one. */
export function useLineEquipment(job: Job): LineEquipmentState {
  const provided = useContext(LineEquipmentContext);
  const value = provided ?? databaseEquipment(job);
  const equipment = byName(value.equipment);
  const locationEquipment = byName(value.locationEquipment ?? equipmentOf(job.locationId).map(toEquipment));
  const isOpen = isEquipmentAttributionOpen();
  const isOnJob = (id: string) => equipment.some((row) => row.id === id);
  return {
    ...value,
    equipment,
    locationEquipment,
    isOpen,
    options: isOpen ? locationEquipment : equipment,
    // Only an open attribution offers pieces outside the job, so only then can one join it.
    onCreate: isOpen ? value.onCreate : undefined,
    isOnJob,
    attach: (id) => {
      if (id != null && isOpen && !isOnJob(id)) value.onAttach?.(id);
    },
    find: (id) => (id == null ? undefined : (equipment.find((row) => row.id === id) ?? locationEquipment.find((row) => row.id === id))),
  };
}

// ---- edits made from the attribution card's side panel ----------------------
//
// The card under the field opens the Equipment side panel; its "General" and
// "Notes" forms can fill in the missing fields, which clears the warning
// (Figma 3434-36823). The edits live here for the session, so every line form
// sees them, and the page's `onEdit` updates its own rows. The Service tab's
// side panel still reads the database row, so it does not show them.

let edits: Record<string, Partial<EquipmentRecord>> = {};
const listeners = new Set<() => void>();

export function editEquipmentRecord(id: string, patch: Partial<EquipmentRecord>) {
  edits = { ...edits, [id]: { ...edits[id], ...patch } };
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const recordOf = (piece: Equipment, locationId: string, allEdits: typeof edits): EquipmentRecord => {
  const base: EquipmentRecord = equipmentById(piece.id) ?? {
    id: piece.id,
    locationId,
    displayName: piece.name,
    category: (piece.category ?? "Other") as EquipmentRecord["category"],
    type: piece.type === "" ? undefined : piece.type,
    manufacturer: piece.manufacturer === "" ? undefined : piece.manufacturer,
    modelNumber: piece.model === "" ? undefined : piece.model,
    serialNumber: piece.serial === "" ? undefined : piece.serial,
    physicalLocation: piece.area === "" ? undefined : piece.area,
    installationDate: piece.installDate === "" ? undefined : piece.installDate,
    ownership: (piece.ownership === "" || piece.ownership == null ? "Unknown" : piece.ownership) as EquipmentRecord["ownership"],
    labelIds: [],
    notes: piece.notes === "" ? undefined : piece.notes,
    createdAt: new Date().toISOString(),
  };
  return { ...base, ...allEdits[piece.id] };
};

/**
 * Reads pieces as the side panel does — the database row (or a created piece
 * mapped onto it) with the session's edits. Re-renders on every edit.
 */
export function useEquipmentRecords(locationId: string): (piece: Equipment) => EquipmentRecord {
  const allEdits = useSyncExternalStore(subscribe, () => edits);
  return (piece) => recordOf(piece, locationId, allEdits);
}

/** The edited record's fields, read the way the rows read them. */
export const editedRow = (piece: Equipment, record: EquipmentRecord): Equipment => ({ ...piece, ...toEquipment(record) });
