import { DISCOUNT_ITEMS, LABOR_ITEMS, OTHER_ITEMS, PRODUCT_ITEMS, TAX_RATE_ITEMS } from "../../data/db";

// The names a pricebook item's Name field is compared with (Figma 3054-8592,
// 2026-12-16): "Compares with all pricebook items of any type, including
// inactive", and the error names the type of the EXISTING item. Built once, so
// no form can compare with its own type only.

export interface PricebookName {
  name: string;
  /** The item's type, as the duplicate error starts — "Labor rate". */
  itemLabel: string;
}

type Named = { name: string }[];

interface PricebookItems {
  laborRates: Named;
  products: Named;
  otherCharges: Named;
  discounts: Named;
  taxRates: Named;
}

/** Every name in the pricebook. A list that is not passed is the demo database's. */
export const pricebookNames = ({
  laborRates = LABOR_ITEMS,
  products = PRODUCT_ITEMS,
  otherCharges = OTHER_ITEMS,
  discounts = DISCOUNT_ITEMS,
  taxRates = TAX_RATE_ITEMS,
}: Partial<PricebookItems> = {}): PricebookName[] => {
  const label = (items: Named, itemLabel: string) => items.map(({ name }) => ({ name, itemLabel }));
  return [
    ...label(laborRates, "Labor rate"),
    ...label(products, "Product"),
    ...label(otherCharges, "Other charge"),
    ...label(discounts, "Discount"),
    ...label(taxRates, "Tax rate"),
  ];
};
