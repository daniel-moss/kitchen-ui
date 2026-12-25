import { createContext, createElement, ReactNode, useContext, useEffect, useRef } from "react";

import { DISCOUNT_SUBTYPES, inventoryLocationOf, LABOR_SUBTYPES, OTHER_SUBTYPES, PRODUCT_SUBTYPES } from "../../../data/db";
import type { Charge } from "../../../data/db";
import { usersById } from "../../../data/users";
import { joinWithSeparator } from "../../../utils/textSeparator";
import { locationTitle } from "../../Product/NewProductForm/InventoryLevelsField";

import type { FieldChange } from "../activityEvents";
import { formatFullDate } from "../SchedulingForm";
import { formatAmount, negative, serviceDates, subtypeName } from "./lineDisplay";

// The Charges modules' activity logs (Figma "Labor Rates" 30697-33457,
// "Products" 30697-35987, "Other Charges" 30697-36034, "Discounts"
// 30697-36081): a line added, removed, or updated. An update is a record in a
// list, so it lists EVERY field of the line's form in form order — the
// unchanged ones tell which line it was (DS doc "Cases").

export type ChargeKind = "labor" | "product" | "other" | "discount";

export interface ChargeLog {
  action: "added" | "removed" | "updated";
  kind: ChargeKind;
  /** The line's title, as the module shows it. */
  name: string;
  /** Updates only: every field, the unchanged ones marked. */
  changes?: FieldChange[];
}

/** Names a piece of the job's equipment for a log value. */
export type EquipmentNamer = (id: string | undefined) => string;

const techName = (id: number | undefined) => (id == null ? "" : (usersById.get(id)?.name ?? ""));

/** A line's fields as the log names them, in the order its edit form shows them. */
function fieldsOf(kind: ChargeKind, charge: Charge, equipmentName: EquipmentNamer): { label: string; value: string; longText?: boolean }[] {
  if (kind === "labor") {
    const labor = charge.labor!;
    const hourly = labor.type === "hourly";
    const perHour = (n: number | null) => (n == null ? undefined : hourly ? `${formatAmount(n)}/hr` : formatAmount(n));
    // The log spells the day out in full, like the other log dates.
    const dates = serviceDates(labor, (iso) => formatFullDate(new Date(iso)));
    return [
      { label: "Subtype", value: subtypeName(LABOR_SUBTYPES, labor.subtypeId) ?? "" },
      { label: dates.plural ? "Service dates" : "Service date", value: dates.text ?? "" },
      { label: "Type", value: hourly ? "Hourly" : "Flat" },
      { label: "Cost", value: perHour(labor.cost) ?? "" },
      { label: "Price", value: perHour(labor.price) ?? "" },
      { label: "Hours", value: hourly ? `${labor.hours} hr` : "" },
      { label: "Equipment attribution", value: equipmentName(labor.equipmentId) },
      { label: "Technician attribution", value: techName(labor.technicianId) },
      { label: "Description", value: labor.description, longText: true },
    ];
  }
  if (kind === "product") {
    const product = charge.product!;
    const location = inventoryLocationOf(product.inventoryLocationId);
    return [
      { label: "Subtype", value: subtypeName(PRODUCT_SUBTYPES, product.subtypeId) ?? "" },
      { label: "Inventory location", value: location != null ? locationTitle(location) : "" },
      { label: "Cost", value: formatAmount(product.cost) },
      { label: "Price", value: formatAmount(product.price) },
      { label: "Quantity", value: String(product.quantity) },
      { label: "Equipment attribution", value: equipmentName(product.equipmentId) },
      { label: "Technician attribution", value: techName(product.technicianId) },
      { label: "Description", value: product.description, longText: true },
    ];
  }
  if (kind === "other") {
    const other = charge.other!;
    return [
      { label: "Subtype", value: subtypeName(OTHER_SUBTYPES, other.subtypeId) ?? "" },
      { label: "Cost", value: formatAmount(other.cost) },
      { label: "Price", value: formatAmount(other.price) },
      { label: "Quantity", value: String(other.quantity) },
      { label: "Equipment attribution", value: equipmentName(other.equipmentId) },
      { label: "Technician attribution", value: techName(other.technicianId) },
      { label: "Description", value: other.description, longText: true },
    ];
  }
  const discount = charge.discount!;
  return [
    { label: "Subtype", value: subtypeName(DISCOUNT_SUBTYPES, discount.subtypeId) ?? "" },
    { label: "Discount", value: formatAmount(negative(discount.discount)) },
    { label: "Quantity", value: String(discount.quantity) },
    { label: "Equipment attribution", value: equipmentName(discount.equipmentId) },
    { label: "Technician attribution", value: techName(discount.technicianId) },
    { label: "Description", value: discount.description, longText: true },
  ];
}

/**
 * Every field of an edited line, before → after, the unchanged ones marked.
 * Empty when nothing changed (no log then). A field only one side has (Hours
 * on a line that turned Flat) reads as emptied / filled.
 */
export function diffChargeLine(kind: ChargeKind, before: Charge, after: Charge, equipmentName: EquipmentNamer): FieldChange[] {
  const was = fieldsOf(kind, before, equipmentName);
  const now = fieldsOf(kind, after, equipmentName);
  const changes = now.map((field, index) => {
    const old = was[index]?.value ?? "";
    return { label: field.label, oldValue: old, newValue: field.value, unchanged: old === field.value };
  });
  return changes.some((change) => !change.unchanged) ? changes : [];
}

/** The equipment namer for a job's own equipment list. */
export const equipmentNamer =
  (equipment: { id: string; name: string; manufacturer?: string }[]): EquipmentNamer =>
  (id) => {
    const piece = id == null ? undefined : equipment.find((row) => row.id === id);
    return piece == null ? "" : joinWithSeparator(piece.name, piece.manufacturer);
  };

// ---- the page's log writer ---------------------------------------------------
//
// The Charges segment shows on the Summary tab AND in the Hold job flow, both
// on the job's saved lines — so both log, through ONE writer the job page
// registers (the same pattern as the Forms module).

type Writer = { current: ((log: ChargeLog) => void) | undefined };
const ChargeLogContext = createContext<Writer | null>(null);

/** Shares one charge-log writer with every Charges segment below it. */
export function ChargeLogProvider({ children }: { children: ReactNode }) {
  const writer = useRef<((log: ChargeLog) => void) | undefined>(undefined);
  return createElement(ChargeLogContext.Provider, { value: writer }, children);
}

/** Registers the job page's writer. */
export function useChargeLogWriter(write: (log: ChargeLog) => void) {
  const writer = useContext(ChargeLogContext);
  useEffect(() => {
    if (writer != null) writer.current = write;
  });
}

/** What a Charges segment calls to log; a no-op outside a provider (stories). */
export function useChargeLog(): (log: ChargeLog) => void {
  const writer = useContext(ChargeLogContext);
  return (log) => writer?.current?.(log);
}
