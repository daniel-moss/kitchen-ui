import { MarkupStrategy, PricebookModifier, PricebookModifierOption } from "./types";

// The demo company's pricebook MODIFIERS, by item id (added 2026-12-18 with the
// "Pricing" tab). Spread onto the labor rates, products and other charges in
// `db.ts`; an item that is not here has none, which is the common case.

type Change = [label: string, markup: number, strategy?: MarkupStrategy];

const option = (id: string, [label, markup, priceStrategy = "fixedMarkup"]: Change): PricebookModifierOption => ({
  id,
  label,
  priceStrategy,
  markup,
});

const select = (id: string, name: string, changes: Change[]): PricebookModifier => ({
  id,
  name,
  type: "select",
  options: changes.map((change, index) => option(`${id}-${index + 1}`, change)),
});

const checkbox = (id: string, name: string, markup: number, strategy?: MarkupStrategy): PricebookModifier => ({
  id,
  name,
  type: "checkbox",
  options: [option(`${id}-1`, ["", markup, strategy])],
});

export const PRICEBOOK_MODIFIERS: Record<string, PricebookModifier[]> = {
  // ---- labor rates ----
  "after-hours-labor": [
    select("mod-tech-level", "Technician level", [
      ["Apprentice", -35],
      ["Journeyman", 0],
      ["Master", 40],
    ]),
    checkbox("mod-holiday", "Holiday", 50, "percentMarkup"),
    checkbox("mod-rooftop", "Rooftop access", 25),
  ],
  "installation-labor": [checkbox("mod-install-night", "Night installation", 30, "percentMarkup")],
  // The INACTIVE demo rate: its rows do not open.
  "old-standard-labor": [checkbox("mod-old-second-floor", "Second floor", 15)],

  // ---- products ----
  "prod-r404a": [
    select("mod-delivery", "Delivery", [
      ["Pick up", 0],
      ["Ground", 35],
      ["Same day", 12.5, "percentMarkup"],
    ]),
    checkbox("mod-own-cylinder", "Customer returns the cylinder", -20),
  ],
  "prod-door-gasket-48": [select("mod-gasket-color", "Color", [["Black", 4.5]])],
  "prod-legacy-ballast": [checkbox("mod-old-mounting", "Mounting kit", 8)],

  // ---- other charges ----
  "other-trip-charge": [
    select("mod-distance", "Distance", [
      ["Up to 25 miles", 0],
      ["25 to 50 miles", 35],
      ["Over 50 miles", 75],
    ]),
    checkbox("mod-toll", "Toll road", 12.5),
  ],
  "other-fuel-surcharge": [checkbox("mod-old-diesel", "Diesel van", 10, "percentMarkup")],
};
