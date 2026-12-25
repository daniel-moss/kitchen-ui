// The demo company's CLIENT PRICE OVERRIDES (added 2026-12-23 with the labor
// rate line form's "Price strategy" captions and "Price breakdown").
//
// Production has two kinds (apps/pricebook/models.py):
//
//   PriceBookClientOverride         the client's OWN price for ONE pricebook
//                                   item. Its `price_strategy` is manual,
//                                   fixed or percent; a markup is applied to
//                                   the item's price (not to its cost). A line
//                                   that uses it is always on Manual.
//   PriceBookClientGeneralOverride  a PERCENT for every item of one type
//                                   (`price_adjustment_percent`). Applied after
//                                   the item's price or markup; the line keeps
//                                   its own strategy.
//
// An item override wins over the general one. Only labor rates are covered
// here — the other line forms do not show overrides yet.

export type ClientOverrideStrategy = "manual" | "fixed" | "percent";

export interface ClientItemOverride {
  /** → CLIENTS. */
  clientId: string;
  /** → LABOR_ITEMS. */
  itemId: string;
  strategy: ClientOverrideStrategy;
  /** "manual": the client's price. */
  price?: number;
  /** "fixed": dollars added to the item's price. "percent": percent of it. Signed. */
  markup?: number;
}

export interface ClientGeneralOverride {
  /** → CLIENTS. */
  clientId: string;
  itemType: "labor";
  /** Signed percent, applied to the price before it. */
  percent: number;
}

export const CLIENT_ITEM_OVERRIDES: ClientItemOverride[] = [
  // Wildwood (the main demo client) has its own diagnostic price.
  { clientId: "wildwood", itemId: "diagnostic-labor", strategy: "manual", price: 120 },
  { clientId: "bayside", itemId: "standard-labor", strategy: "fixed", markup: 15 },
  { clientId: "harbour", itemId: "after-hours-labor", strategy: "percent", markup: -5 },
];

export const CLIENT_GENERAL_OVERRIDES: ClientGeneralOverride[] = [
  // Every other Wildwood labor rate is 10% off.
  { clientId: "wildwood", itemType: "labor", percent: -10 },
];

export const clientItemOverrideOf = (clientId: string, itemId: string) =>
  CLIENT_ITEM_OVERRIDES.find((row) => row.clientId === clientId && row.itemId === itemId);

export const clientGeneralOverrideOf = (clientId: string, itemType: ClientGeneralOverride["itemType"]) =>
  CLIENT_GENERAL_OVERRIDES.find((row) => row.clientId === clientId && row.itemType === itemType);
