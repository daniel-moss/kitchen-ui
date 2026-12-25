import AvatarUser from "../../../components/Avatar/AvatarUser";
import ValueDisplay from "../../../components/ValueDisplay/ValueDisplay";
import { formatDay } from "../../../app/listData";
import { itemOverridePrice, laborPriceSteps, sortPicks } from "../../../data/db";
import type { DiscountLine, Job, LaborItem, LaborLine, LaborOverrides, LineModifierPick, OtherLine, ProductLine } from "../../../data/db";
import { markupText } from "../../shared/Modifiers/modifierRules";
import { users } from "../../../data/users";
import { joinWithSeparator } from "../../../utils/textSeparator";

import { useLineEquipment } from "./lineEquipment";

// How a charge line's values READ in the Job Details Charges segment (Figma
// 29380-42876, 2026-11-13). Copied from ../ChargesModule/lineDisplay.tsx when
// the concepts were frozen — the two copies are separate on purpose.

export const subtypeName = (list: { id: string; name: string }[], id: string | null | undefined) =>
  id == null ? undefined : list.find((row) => row.id === id)?.name;

/** Money keeps up to 3 decimals — the most a line's price can carry. */
export const round3 = (n: number) => Math.round(n * 1000) / 1000;

/**
 * Every amount in the Charges segment (Daniel, 2026-11-13): min 2, max 3
 * decimals — the third only when it is not 0. "$150.00", "$12.345". A
 * negative amount gets the true minus sign (U+2212), like `formatCurrency`.
 */
export const formatAmount = (dollars: number): string =>
  round3(dollars)
    .toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 3 })
    .replace(/^-/, "−");

const sameDay = (a: string, b: string) => a.slice(0, 10) === b.slice(0, 10);

/** What a labour line bills: Price × Hours (hourly) or the Price. */
export const laborAmount = (labor: LaborLine) => (labor.type === "hourly" ? round3(labor.price * (labor.hours ?? 0)) : labor.price);

/**
 * "Jan 1, 2027" for one day; a range carries the year on BOTH dates,
 * "Jan 1, 2027 → Jan 2, 2027" (Figma 29380-43083; the arrow glyph since 2026-12-25).
 */
/** `format` = how one day reads: the module's short date by default; the
 *  activity log passes the full date (Daniel, 2026-11-29). */
export function serviceDates(labor: LaborLine, format: (iso: string) => string = formatDay): { plural: boolean; text?: string } {
  const { serviceStart: start, serviceEnd: end } = labor;
  if (start == null) return { plural: false };
  if (end == null || sameDay(start, end)) return { plural: false, text: format(start) };
  return { plural: true, text: `${format(start)} → ${format(end)}` };
}

/**
 * The Equipment + Technician rows — each only when the job has any to
 * attribute. The equipment is the job's live list (./lineEquipment), so a piece
 * created from a line form reads "Name · Manufacturer" here too.
 */
export function AttributionRows({ job, equipmentId, technicianId }: { job: Job; equipmentId?: string; technicianId?: number }) {
  const { equipment, find } = useLineEquipment(job);
  // Found anywhere at the location: the piece may have left the job since.
  const piece = find(equipmentId);
  const tech = technicianId != null ? users.find((user) => user.id === technicianId) : undefined;
  return (
    <>
      {(equipment.length > 0 || piece != null) && (
        <ValueDisplay label="Equipment" value={piece != null ? joinWithSeparator(piece.name, piece.manufacturer) : undefined} />
      )}
      {(job.assigneeIds?.length ?? 0) > 0 && (
        <ValueDisplay label="Technician" value={tech?.name} slotLeft={tech != null ? <AvatarUser size="xs" imageSrc={tech.avatar} /> : undefined} />
      )}
    </>
  );
}

/** What a product line bills: Price × Quantity. */
export const productAmount = (product: ProductLine) => round3(product.price * product.quantity);

/** What an other-charge line bills: Price × Quantity. */
export const otherAmount = (other: OtherLine) => round3(other.price * other.quantity);

/**
 * A positive discount as the negative number it reads as. Zero stays a plain 0
 * (not −0) so it reads "$0.00": zero has no sign (Daniel, 2026-11-03).
 */
export const negative = (n: number) => (n === 0 ? 0 : -n);

/**
 * What a line COST the company — the Profitability module (Figma 21823-86710,
 * Daniel 2026-11-14): Cost × Hours (hourly) or the Cost (flat) for labour,
 * Cost × Quantity for products and other charges. Discounts have no cost.
 */
export const laborCost = (labor: LaborLine) => (labor.type === "hourly" ? round3((labor.cost ?? 0) * (labor.hours ?? 0)) : (labor.cost ?? 0));
export const productCost = (product: ProductLine) => round3(product.cost * product.quantity);
export const otherCost = (other: OtherLine) => round3(other.cost * other.quantity);

/** What a discount line takes off: Discount × Quantity — negative. */
export const discountAmount = (discount: DiscountLine) => negative(round3(discount.discount * discount.quantity));

// ---- a labor line's price details (Figma "Shared ValueDisplays" 29380-43764, 2026-12-25) ----

/** "50.00%", "−10.00%": a negative percent has a minus, a positive one no sign. Min 2, max 3 decimals. */
export const percentText = (value: number) =>
  `${value < 0 ? "−" : ""}${Math.abs(value).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 3 })}%`;

/** "+$50.00", "−$10.00": a fixed amount always carries its sign. */
export const signedAmount = (value: number) => `${value < 0 ? "−" : "+"}${formatAmount(Math.abs(value))}`;

/** One row per picked modifier, in the item's order. "View financials" OFF: the option alone, "Yes" on a checkbox. */
export function modifierRows(picks: LineModifierPick[], rate: LaborItem | undefined, financials: boolean) {
  return sortPicks(picks, rate?.modifiers).map((pick) => (
    <ValueDisplay
      key={pick.modifierId}
      label={pick.modifierName}
      value={
        pick.type === "checkbox" ? (financials ? markupText(pick) : "Yes") : financials ? `${pick.optionLabel} (${markupText(pick)})` : pick.optionLabel
      }
    />
  ));
}

/**
 * What a labor line's price is made of: "Price strategy", "Client override"
 * (only when an override changes the price) and the picked modifiers — the
 * rows between "Cost" and "Price" in the expanded row. Without "View
 * financials" only the modifiers stay.
 */
export function laborPriceDetails(labor: LaborLine, rate: LaborItem | undefined, overrides: LaborOverrides, financials: boolean) {
  const picks = labor.modifierPicks ?? [];
  if (!financials || rate == null) return { strategy: null, override: null, modifiers: modifierRows(picks, rate, financials) };
  const hourly = labor.type === "hourly";
  const strategy = labor.priceStrategy ?? "manual";
  const steps = laborPriceSteps(
    { strategy, price: labor.basePrice ?? labor.price, fixedMarkup: labor.fixedMarkup, percentMarkup: labor.percentMarkup },
    labor.cost ?? 0,
    rate,
    overrides,
    picks,
  );
  const strategyText =
    strategy === "fixedMarkup"
      ? `Fixed markup (${signedAmount(labor.fixedMarkup ?? 0)})`
      : strategy === "percentMarkup"
        ? `Percent markup (${percentText(labor.percentMarkup ?? 0)})`
        : steps.source === "typed"
          ? "Typed by hand"
          : "Manual";
  let overrideText: string | undefined;
  if (steps.general != null) {
    overrideText = `${percentText(steps.general.percent)} for all labor rates`;
  } else if (steps.source === "itemOverride" && overrides.item != null) {
    const item = overrides.item;
    overrideText =
      item.strategy === "fixed"
        ? `${signedAmount(item.markup ?? 0)} for this item`
        : item.strategy === "percent"
          ? `${percentText(item.markup ?? 0)} for this item`
          : `${formatAmount(itemOverridePrice(item, rate))}${hourly ? "/hr" : ""} for this item`;
  }
  return {
    strategy: <ValueDisplay label="Price strategy" value={strategyText} />,
    override: overrideText != null ? <ValueDisplay label="Client override" value={overrideText} /> : null,
    modifiers: modifierRows(picks, rate, financials),
  };
}
