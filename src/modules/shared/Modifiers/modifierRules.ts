import { MarkupStrategy, PricebookModifier, PricebookModifierOption, PricebookModifierType } from "../../../data/db/types";
import { TEXT_SEPARATOR } from "../../../utils/textSeparator";
import { decimalText, MAX_TEXT, money, numberOf, overLimitError, padMoneyOnBlur } from "../../Product/NewProductForm/productRules";

// Every rule of the pricebook MODIFIERS in one place (Figma file
// qhebbfbPHDVnv8IF1EC7Zg, page "Shared Modules" → Modifiers 3366-29628).
//
// A modifier changes the item's price when it is added to a line: a SELECT is
// a list of options, a CHECKBOX is one price change that is on or off. Each
// option — and the checkbox itself — carries a fixed or a percent markup.
//
//   Name / Label     100 characters, "Enter Name" / "Enter Label".
//   Fixed markup     signed, 3 decimals, 7 digits before the dot, no minimum.
//   Percent markup   signed, 3 decimals, 3 digits before the dot, −100% or more.
//
// The markup is NOT checked against the cost or the price: documented apart
// from the shared "Price strategy" field on purpose (Daniel, 2026-12-18).

export const MAX_MODIFIER_TEXT = MAX_TEXT;
export const MIN_PERCENT = -100;

export const TYPE_LABEL: Record<PricebookModifierType, string> = { select: "Select", checkbox: "Checkbox" };
/** The row avatar's icon. */
export const TYPE_ICON: Record<PricebookModifierType, string> = { select: "list-radio", checkbox: "square-check" };
export const STRATEGY_LABEL: Record<MarkupStrategy, string> = { fixedMarkup: "Fixed markup", percentMarkup: "Percent markup" };

let created = 0;
export const newModifierId = (prefix: "modifier" | "option") => `${prefix}-${Date.now()}-${created++}`;

// ---- the signed number fields -------------------------------------------------

/**
 * What a typed text means: a comma is the dot, and a hyphen, an en dash or an
 * em dash is the minus sign ("−") the field shows.
 */
export const signedText = (value: string) => decimalText(value).replace(/[-–—]/g, "−");

export const isFixedMarkupText = (value: string) => /^−?\d{0,7}(\.\d{0,3})?$/.test(value);
export const isPercentMarkupText = (value: string) => /^−?\d{0,3}(\.\d{0,3})?$/.test(value);

/** Nothing a number could be read from: "", "−", ".", "−.". */
export const isBlankSigned = (value: string) => /^−?\.?$/.test(value.trim());
/** "−25.00" → −25. Never −0. */
export const signedNumber = (value: string) => numberOf(value.replace("−", "-")) || 0;
/** On blur: at least two decimals, and a half-typed "−" is cleared. */
export const padSigned = (value: string) => (isBlankSigned(value) ? "" : padMoneyOnBlur(value.replace("−", "-")).replace("-", "−"));

// ---- the price draft ----------------------------------------------------------

/** The modifier "Price strategy" field while it is edited. No default strategy. */
export interface ModifierPriceValues {
  strategy?: MarkupStrategy;
  fixedMarkup: string;
  percentMarkup: string;
}

export const EMPTY_MODIFIER_PRICE: ModifierPriceValues = { fixedMarkup: "", percentMarkup: "" };

export const priceValuesOf = (option?: Pick<PricebookModifierOption, "priceStrategy" | "markup">): ModifierPriceValues =>
  option == null
    ? EMPTY_MODIFIER_PRICE
    : { ...EMPTY_MODIFIER_PRICE, strategy: option.priceStrategy, [option.priceStrategy]: padSigned(signedText(String(option.markup))) };

export function modifierPriceCheck(values: ModifierPriceValues) {
  const text = values.strategy == null ? "" : values[values.strategy];
  const missingStrategy = values.strategy == null;
  const missingMarkup = !missingStrategy && isBlankSigned(text);
  const tooLow = values.strategy === "percentMarkup" && signedNumber(text) < MIN_PERCENT;
  return {
    missingStrategy,
    missingMarkup,
    tooLow,
    markup: signedNumber(text),
    /** True when the field stops the form. */
    blocks: missingStrategy || missingMarkup || tooLow,
  };
}

// ---- the copy -----------------------------------------------------------------

/** "+$25.00", "10.00%", "−10.00%", "$0.00" — zero has no sign, and no "/hr" anywhere. */
export const markupText = ({ priceStrategy, markup }: Pick<PricebookModifierOption, "priceStrategy" | "markup">) => {
  // A negative value has a minus; a positive FIXED amount a plus; a positive
  // percent no sign (Figma "Modifiers" ValueDisplay, Daniel 2026-12-25).
  const sign = markup < 0 ? "−" : markup > 0 && priceStrategy === "fixedMarkup" ? "+" : "";
  const size = Math.abs(markup);
  return (
    sign +
    (priceStrategy === "fixedMarkup"
      ? money(size)
      : `${size.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 3 })}%`)
  );
};

/** The row's caption: "Select · 3 options", "Checkbox · +$25.00". */
export const modifierCaption = ({ type, options }: PricebookModifier) =>
  [TYPE_LABEL[type], type === "select" ? `${options.length} ${options.length === 1 ? "option" : "options"}` : markupText(options[0])].join(
    TEXT_SEPARATOR,
  );

/** The "Change to Checkbox?" Prompt's body. `options` has two or more. */
export const changeToCheckboxBody = (options: PricebookModifierOption[]) => {
  const [first, ...rest] = options;
  // An option that came from a Checkbox can still have no label.
  const kept = first.label === "" ? markupText(first) : `${first.label} (${markupText(first)})`;
  const removed = rest.length === 1 ? "The other option will be removed." : `The other ${rest.length} options will be removed.`;
  return `A checkbox has only one price change. Only the first option, ${kept}, will be kept. ${removed}`;
};

// ---- the name -----------------------------------------------------------------

/**
 * The Name's three problems. A duplicate is another modifier of the SAME TYPE
 * in the same item, ignoring case — it speaks while typing and when the type
 * changes. "Enter Name" waits for the button.
 */
export const modifierNameIssues = (name: string, type: PricebookModifierType | undefined, others: PricebookModifier[]) => {
  const key = (value: string) => value.trim().toLowerCase();
  const missing = key(name) === "";
  return {
    missing,
    tooLong: overLimitError(name, MAX_MODIFIER_TEXT),
    duplicate:
      !missing && type != null && others.some((row) => row.type === type && key(row.name) === key(name))
        ? `A ${type} with this name already exists`
        : undefined,
  };
};
