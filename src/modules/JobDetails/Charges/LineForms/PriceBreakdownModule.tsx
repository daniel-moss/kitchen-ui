import clsx from "clsx";

import DisplayModule from "../../../../components/DisplayModule/DisplayModule";
import ItemText from "../../../../components/ItemText/ItemText/ItemText";
import ItemTextBlock from "../../../../components/ItemText/ItemText/ItemTextBlock";
import { itemMarkupOf, itemStrategyOf } from "../../../../data/db";
import type { LaborItem, LaborOverrides, LinePricing, PriceSteps } from "../../../../data/db";
import { money } from "../../../Product/NewProductForm/productRules";

import styles from "./LineForms.module.scss";

// The line form's "Price breakdown" (Figma "Shared Modules" → Price Breakdown
// 3479-48238, 2026-12-23). A closed accordion; its header shows the line's
// price, its body every step that made it, ending on "Price".
//
//   Shown only with "View financials" ON. On Manual only when there is a
//   step to show: picked modifiers, a client override or a typed price.
//   Without "Pricebook View" Full the pricebook's own rows and the overrides
//   are hidden: "Price before modifiers", the modifiers, Price — and only
//   when modifiers are picked.
//   Values carry a sign ("+$N.NN" / "−$N.NN"; 0.00 has none), "/hr" on
//   Hourly. A row the line no longer uses is struck through. If modifiers
//   bring the price below zero, Price shows $0.00 and the rows don't add up.

interface Row {
  label: string;
  value: string;
  struck?: boolean;
}

const round = (value: number) => Math.round(value * 1000) / 1000;

/** "10.00%", "−5.00%" — the percent in a row's parentheses. */
const percentText = (value: number) =>
  `${value < 0 ? "−" : ""}${Math.abs(value).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 3 })}%`;

interface PriceBreakdownModuleProps {
  pricing: LinePricing;
  steps: PriceSteps;
  /** The line's cost; a missing cost counts as $0.00. */
  cost: number;
  rate: LaborItem;
  overrides: LaborOverrides;
  hourly: boolean;
  /** "Pricebook View" is Full — the pricebook and override rows show. */
  fullView: boolean;
  /** The item type in plural for the general override row: "labor rates". */
  pluralNoun: string;
}

/** True when the module has anything to show (it renders nothing otherwise). */
export function hasPriceBreakdown(pricing: LinePricing, steps: PriceSteps, fullView: boolean) {
  if (steps.modifiers.length > 0) return true;
  if (!fullView) return false;
  if (pricing.strategy !== "manual") return true;
  return steps.source === "typed" || steps.source === "itemOverride" || steps.general != null;
}

export default function PriceBreakdownModule({ pricing, steps, cost, rate, overrides, hourly, fullView, pluralNoun }: PriceBreakdownModuleProps) {
  if (!hasPriceBreakdown(pricing, steps, fullView)) return null;

  const unit = hourly ? "/hr" : "";
  const plain = (value: number) => money(value === 0 ? 0 : value) + unit;
  const signed = (value: number) => {
    const v = round(value);
    return v === 0 ? money(0) + unit : (v > 0 ? "+" : "") + money(v) + unit;
  };

  // The markup row of a strategy, from a cost. Only when the markup is provided.
  const markupRow = (strategy: LinePricing["strategy"], markup: number | undefined, from: number, struck = false): Row[] => {
    if (markup == null) return [];
    if (strategy === "fixedMarkup") return [{ label: "Fixed markup", value: signed(markup), struck }];
    if (strategy === "percentMarkup") return [{ label: `Percent markup (${percentText(markup)})`, value: signed((from * markup) / 100), struck }];
    return [];
  };
  // The pricebook item's own rows: "Item price" on Manual, "Cost" + its markup otherwise.
  const itemRows = (struck: boolean): Row[] =>
    itemStrategyOf(rate) === "manual"
      ? [{ label: "Item price", value: plain(rate.rate), struck }]
      : [{ label: "Cost", value: plain(cost), struck }, ...markupRow(itemStrategyOf(rate), itemMarkupOf(rate), cost, struck)];
  const generalLabel = (percent: number) => `Client override for all ${pluralNoun} (${percentText(percent)})`;

  const rows: Row[] = [];
  if (!fullView) {
    rows.push({ label: "Price before modifiers", value: plain(steps.beforeModifiers) });
  } else if (steps.source === "typed") {
    // A typed price replaces the item price and the general override.
    rows.push(...itemRows(true));
    if (overrides.generalPercent != null) {
      const from = itemStrategyOf(rate) === "manual" ? rate.rate : steps.base;
      rows.push({ label: generalLabel(overrides.generalPercent), value: signed((from * overrides.generalPercent) / 100), struck: true });
    }
    rows.push({ label: "Typed by hand", value: plain(steps.base) });
  } else if (steps.source === "itemOverride" && overrides.item != null) {
    const override = overrides.item;
    if (override.strategy === "manual") {
      rows.push(...itemRows(true), { label: "Client override for this item", value: plain(steps.base) });
    } else {
      const markup = override.markup ?? 0;
      rows.push(
        { label: "Item price", value: plain(rate.rate) },
        override.strategy === "percent"
          ? { label: `Client override for this item (${percentText(markup)})`, value: signed((rate.rate * markup) / 100) }
          : { label: "Client override for this item", value: signed(markup) },
      );
    }
  } else {
    // From the pricebook item, or a markup changed on this line.
    if (pricing.strategy === "manual") rows.push({ label: "Item price", value: plain(steps.base) });
    else
      rows.push(
        { label: "Cost", value: plain(cost) },
        ...markupRow(pricing.strategy, pricing.strategy === "fixedMarkup" ? pricing.fixedMarkup : pricing.percentMarkup, cost),
      );
    if (steps.general != null) rows.push({ label: generalLabel(steps.general.percent), value: signed(steps.general.amount) });
  }

  // Modifiers, in the Modifiers module's order: "Modifier: Option" / "Modifier", percent in brackets.
  for (const { pick, amount } of steps.modifiers) {
    const name = pick.type === "select" ? `${pick.modifierName}: ${pick.optionLabel}` : pick.modifierName;
    rows.push({ label: pick.priceStrategy === "percentMarkup" ? `${name} (${percentText(pick.markup)})` : name, value: signed(amount) });
  }

  return (
    <DisplayModule
      variant="accordion"
      defaultOpen={false}
      title="Price breakdown"
      textRight={<ItemTextBlock align="right" variant="title" title={plain(steps.final)} />}
      content={
        <div className={styles.breakdown}>
          {rows.map((row, index) => (
            <ItemText
              key={index}
              title={row.label}
              titleStyle="bodyRegular"
              titleColor={row.struck ? "placeholder" : "subtle"}
              titleClassName={clsx(row.struck && styles.struck)}
              right={
                <ItemTextBlock
                  align="right"
                  title={row.value}
                  titleStyle="bodyRegular"
                  titleColor={row.struck ? "placeholder" : "subtle"}
                  titleClassName={clsx(row.struck && styles.struck)}
                />
              }
            />
          ))}
          <ItemText title="Price" right={<ItemTextBlock align="right" title={plain(steps.final)} />} />
        </div>
      }
    />
  );
}
