import { ClientItemOverride, clientGeneralOverrideOf, clientItemOverrideOf } from "./clientOverrides";
import { LaborItem, MarkupStrategy, PricebookModifier, PricebookModifierType, PriceStrategy } from "./types";

// How a labor rate LINE gets its price (2026-12-23, the Figma docs "Price
// strategy" 3114-24472, "Modifiers" 3472-45172 and "Price breakdown"
// 3479-48238). Plain math, no React: the line form, the breakdown and the
// demo's seeded lines (`jobCharges.ts`) all read it, so they cannot disagree.
//
//   1. The STRATEGY gives a price: Manual = the typed price; a markup = Cost
//      + amount, or Cost × (1 + percent / 100).
//   2. The client's GENERAL override (a percent for every labor rate) is
//      applied to that — unless the price was typed by hand or the client has
//      its own price for this item.
//   3. MODIFIERS: every percent is counted from the price before any option
//      (they do not stack), fixed amounts are added after. Never below $0.00.

/** One modifier choice the line keeps. A COPY: a later pricebook edit does not change it. */
export interface LineModifierPick {
  modifierId: string;
  modifierName: string;
  /** The modifier's type when it was picked. */
  type: PricebookModifierType;
  optionId: string;
  /** "" on a checkbox. */
  optionLabel: string;
  priceStrategy: MarkupStrategy;
  markup: number;
}

const round = (value: number) => Math.round(value * 1000) / 1000;

/** The pricebook stores "fixed" / "percent"; the field speaks "fixedMarkup" / "percentMarkup". */
export const itemStrategyOf = (rate: LaborItem): PriceStrategy =>
  rate.priceStrategy === "fixed" ? "fixedMarkup" : rate.priceStrategy === "percent" ? "percentMarkup" : "manual";

/** The item's markup in its own strategy's unit — 0 on Manual. */
export const itemMarkupOf = (rate: LaborItem): number =>
  rate.priceStrategy === "fixed" ? (rate.priceAdjustmentAmount ?? 0) : rate.priceStrategy === "percent" ? (rate.priceAdjustmentPercent ?? 0) : 0;

export interface LaborOverrides {
  /** The client's own price for this item. Wins over the general override. */
  item?: ClientItemOverride;
  /** The client's percent for every labor rate. Absent when `item` is set. */
  generalPercent?: number;
}

export function laborOverridesOf(clientId: string | undefined, rate: LaborItem): LaborOverrides {
  if (clientId == null) return {};
  const item = clientItemOverrideOf(clientId, rate.id);
  return item != null ? { item } : { generalPercent: clientGeneralOverrideOf(clientId, "labor")?.percent };
}

/** The client's price for the item: its own, or the item's price with the override's markup. */
export function itemOverridePrice(override: ClientItemOverride, rate: LaborItem): number {
  const markup = override.markup ?? 0;
  if (override.strategy === "fixed") return round(rate.rate + markup);
  if (override.strategy === "percent") return round(rate.rate * (1 + markup / 100));
  return override.price ?? rate.rate;
}

/** A line's price strategy and its values. */
export interface LinePricing {
  strategy: PriceStrategy;
  /** The Manual price (the field's own Price). Before the general override and modifiers. */
  price: number;
  fixedMarkup?: number;
  percentMarkup?: number;
}

/**
 * What a NEW line's price strategy opens with, and what "Reset" puts back:
 * the client's own price for the item (always Manual), or the item's
 * strategy and value. The Manual price starts at the item's price under a
 * markup too, so switching to Manual starts from it.
 */
export function originalLaborPricing(rate: LaborItem, overrides: LaborOverrides): LinePricing {
  if (overrides.item != null) return { strategy: "manual", price: itemOverridePrice(overrides.item, rate) };
  return {
    strategy: itemStrategyOf(rate),
    price: rate.rate,
    fixedMarkup: rate.priceStrategy === "fixed" ? itemMarkupOf(rate) : undefined,
    percentMarkup: rate.priceStrategy === "percent" ? itemMarkupOf(rate) : undefined,
  };
}

/**
 * Where the price comes from — the "Price strategy" caption.
 *   item            "From the pricebook item"
 *   itemAndGeneral  "From the pricebook item and the client's override"
 *   itemOverride    "From the client's override for this item"
 *   typed           "Price typed by hand · Reset" (Manual)
 *   changed         "Changed on this line · Reset" (a markup)
 */
export type PriceSource = "item" | "itemAndGeneral" | "itemOverride" | "typed" | "changed";

export function priceSourceOf(pricing: LinePricing, rate: LaborItem, overrides: LaborOverrides): PriceSource {
  const fromItem = overrides.generalPercent != null ? "itemAndGeneral" : "item";
  if (pricing.strategy === "manual") {
    if (overrides.item != null) return pricing.price === itemOverridePrice(overrides.item, rate) ? "itemOverride" : "typed";
    return itemStrategyOf(rate) === "manual" && pricing.price === rate.rate ? fromItem : "typed";
  }
  const markup = pricing.strategy === "fixedMarkup" ? pricing.fixedMarkup : pricing.percentMarkup;
  return overrides.item == null && pricing.strategy === itemStrategyOf(rate) && markup === itemMarkupOf(rate) ? fromItem : "changed";
}

/** The price the strategy alone gives. A missing cost or price counts as $0.00. */
export function strategyPrice(pricing: LinePricing, cost: number): number {
  if (pricing.strategy === "fixedMarkup") return round(cost + (pricing.fixedMarkup ?? 0));
  if (pricing.strategy === "percentMarkup") return round(cost * (1 + (pricing.percentMarkup ?? 0) / 100));
  return pricing.price;
}

export interface PriceSteps {
  source: PriceSource;
  /** What the strategy gives. */
  base: number;
  /** The general override, when it applies: its percent and the dollars it adds. */
  general?: { percent: number; amount: number };
  /** The price the modifiers are counted from. */
  beforeModifiers: number;
  /** Each picked option and the dollars it adds, in the item's order. */
  modifiers: { pick: LineModifierPick; amount: number }[];
  /** The line's price. Never below $0.00. */
  final: number;
}

export function laborPriceSteps(
  pricing: LinePricing,
  cost: number,
  rate: LaborItem,
  overrides: LaborOverrides,
  picks: LineModifierPick[],
): PriceSteps {
  const source = priceSourceOf(pricing, rate, overrides);
  const base = strategyPrice(pricing, cost);
  // A typed price replaces the item price AND the override.
  const general =
    overrides.generalPercent != null && source !== "typed" && source !== "itemOverride"
      ? { percent: overrides.generalPercent, amount: round((base * overrides.generalPercent) / 100) }
      : undefined;
  const beforeModifiers = round(base + (general?.amount ?? 0));
  const modifiers = picks.map((pick) => ({
    pick,
    amount: pick.priceStrategy === "percentMarkup" ? round((beforeModifiers * pick.markup) / 100) : pick.markup,
  }));
  const final = Math.max(0, round(beforeModifiers + modifiers.reduce((sum, row) => sum + row.amount, 0)));
  return { source, base, general, beforeModifiers, modifiers, final };
}

/** The picks in the item's order — the order the Modifiers module lists them in. */
export const sortPicks = (picks: LineModifierPick[], modifiers: PricebookModifier[] = []) =>
  [...picks].sort(
    (a, b) => modifiers.findIndex((row) => row.id === a.modifierId) - modifiers.findIndex((row) => row.id === b.modifierId),
  );

/**
 * The picks the pricebook item no longer has (the "Removed Modifiers" state):
 * a deleted modifier, a deleted option, or a Select that became a Checkbox.
 */
export function splitRemovedPicks(picks: LineModifierPick[], modifiers: PricebookModifier[] = []) {
  const kept: LineModifierPick[] = [];
  const removed: LineModifierPick[] = [];
  for (const pick of picks) {
    const modifier = modifiers.find((row) => row.id === pick.modifierId);
    const gone =
      modifier == null ||
      !modifier.options.some((option) => option.id === pick.optionId) ||
      (pick.type === "select" && modifier.type === "checkbox");
    (gone ? removed : kept).push(pick);
  }
  return { kept, removed };
}

export const pickOf = (modifier: PricebookModifier, optionId: string): LineModifierPick => {
  const option = modifier.options.find((row) => row.id === optionId)!;
  return {
    modifierId: modifier.id,
    modifierName: modifier.name,
    type: modifier.type,
    optionId,
    optionLabel: option.label,
    priceStrategy: option.priceStrategy,
    markup: option.markup,
  };
};
