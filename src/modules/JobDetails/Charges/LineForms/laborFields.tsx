import CheckboxItem from "../../../../components/Checkbox/CheckboxItem";
import DateField from "../../../../components/Fields/DateField/DateField";
import InputGroup from "../../../../components/Fields/InputGroup/InputGroup";
import Input from "../../../../components/Input/Input";
import RadioGroup from "../../../../components/Radio/RadioGroup";
import RadioItem from "../../../../components/Radio/RadioItem";
import { ReactNode, useState } from "react";

import {
  canViewJobFinancials,
  COMPANY,
  hasPermission,
  LABOR_SUBTYPES,
  laborPriceSteps,
  sortPicks,
} from "../../../../data/db";
import type { Job, LaborItem, LaborLine, LaborOverrides, LineModifierPick, LinePricing, PriceSource, PriceSteps } from "../../../../data/db";
import { Breakpoint } from "../../../../hooks/useIsDesktop";
import { formatCompactDate } from "../../../../utils/calendar";
import { isBlank, numberOf } from "../../../Product/NewProductForm/productRules";
import { SubtypeField } from "../../../shared/pricebookFields";
import PriceStrategyField, { PriceStrategyState, PriceStrategyValues } from "../../../shared/PriceStrategyField";
import { TEXT_SEPARATOR } from "../../../../utils/textSeparator";

import LineModifiersModule from "./LineModifiersModule";
import PriceBreakdownModule from "./PriceBreakdownModule";
import { costMismatchHelp, dayOf, hoursHelpText, isoOf, MoneyInput, moneyText, numberText, NumberInput } from "./lineFormParts";
import styles from "./LineForms.module.scss";

// A labor rate line's INPUTS, used by the one-dialog form (./LaborLineForm),
// grouped as its three modules (Figma 3434-32896, re-ordered 2026-12-24):
//   Work     — Service date, Type, Hours
//   Pricing  — Cost, Price strategy, Modifiers, Price breakdown
//   Details  — Subtype, Equipment / Technician attribution, Description
//
//   Subtype          pre-filled from the rate when it has one.
//   Service date     (Figma 29380-43151, 2026-11-14) ONE DateField + an inline
//                    "Multi-day job" checkbox 12px below, off by default.
//                    Pre-selected from the job's "Scheduled for" day, with the
//                    help text "Pre-selected based on "Scheduled for" date"
//                    while Start is still that day (End is never
//                    pre-selected); empty when the job has no "Scheduled
//                    for". Full date with weekday on both breakpoints.
//                    Missing on submit: "Choose Service date".
//   Service dates    "Multi-day job" ticked: an InputGroup of two DateFields —
//                    Start, End (placeholders "Start date" / "End date"; the
//                    single field has none). Ticking starts End EMPTY (Figma
//                    29380-43152, 2026-11-14). End must be AFTER Start — the
//                    picker disables Start's day and every day before it,
//                    and a typed End on or before Start is dropped. A Start
//                    on or after End moves End to the day after Start
//                    (Daniel, 2026-11-14). Either one missing on
//                    submit: the whole group in error, "Provide Service
//                    dates". Full dates on desktop, compact on mobile.
//                    Unticking keeps Start only. A saved line with two
//                    different days opens ticked.
//   Type             Hourly / Flat cards — pre-selected from the rate. Hourly
//                    adds "per hour" to Cost and Price, and the Hours field.
//   Cost             OPTIONAL on a job line (2026-12-23, Figma 3054-8673).
//                    "Doesn't match the pricebook · Edit pricebook" (info)
//                    whenever it differs from the rate's — a cleared cost
//                    counts; changing it back hides it. The link only with
//                    "Pricebook Edit" Full.
//   Price strategy   the shared field (Figma 3114-24472), pre-filled from the
//                    rate or the client's own price for it; its Manual Price
//                    is optional. The caption says where the price comes
//                    from (`linePricing.ts` PriceSource); "Reset" (Pricebook
//                    View Full only) puts the original values back.
//   Modifiers        the rate's modifiers (./LineModifiersModule).
//   Price breakdown  every step of the price (./PriceBreakdownModule).
//   Hours            Hourly only; required, more than 0 — both checked on
//                    submit. Empty by default; the help text shows the job's
//                    estimated duration and the time logged so far.
//
// "View financials" OFF hides Cost, Price strategy and Price breakdown, and
// the prices in Modifiers.
//
// CUSTOM line (Figma "Custom / Desktop" 3507-52798, 2026-12-24) — "Add custom
// labor rate" in the Labor rates list: no pricebook rate behind it, so the
// form starts from `customLaborTemplate()`. Work opens with Name (the
// pricebook's shared Name field); Type starts on Hourly; Pricing is only
// Cost + Price strategy (Manual, both money fields empty, no caption — there
// is no item to compare with; markups are allowed, like production); Details
// keeps Subtype. "View financials" OFF: no Pricing module.

/**
 * The custom line's template — a stand-in rate with nothing in it: Hourly,
 * Manual, no cost, price, subtype, description or modifiers.
 */
export const customLaborTemplate = (): LaborItem => ({
  id: "custom",
  name: "",
  status: "review",
  isActive: true,
  subtypeId: null,
  description: "",
  cost: 0,
  rate: 0,
  unitType: "hourly",
  taxable: COMPANY.pricebookDefaultTaxableLabor,
  labelIds: [],
  lastModifiedAt: "",
  notes: "",
  createdAt: "",
  priceStrategy: "manual",
  needsSyncing: false,
});

export interface LaborValues {
  subtypeId: string | null;
  start: Date | null;
  /** Equals `start` while `multiDay` is off. */
  end: Date | null;
  /** "Multi-day job" — Start + End instead of one date. */
  multiDay: boolean;
  type: LaborLine["type"];
  cost: string;
  hours: string;
  description: string;
  equipmentId?: string;
  technicianId?: number;
  /** The picked modifier options, in the rate's order. */
  picks: LineModifierPick[];
}

/** What the inputs open with — the line's values, or the rate as a template. */
export const laborValuesOf = (job: Job, rate: LaborItem, line: LaborLine | null | undefined): LaborValues =>
  line != null
    ? {
        subtypeId: line.subtypeId,
        start: dayOf(line.serviceStart),
        end: dayOf(line.serviceEnd),
        multiDay: dayOf(line.serviceStart)?.getTime() !== dayOf(line.serviceEnd)?.getTime(),
        type: line.type,
        cost: moneyText(line.cost ?? undefined),
        hours: numberText(line.hours),
        description: line.description,
        equipmentId: line.equipmentId,
        technicianId: line.technicianId,
        picks: line.modifierPicks ?? [],
      }
    : {
        subtypeId: rate.subtypeId ?? null,
        start: dayOf(job.scheduledFor),
        end: dayOf(job.scheduledFor),
        multiDay: false,
        type: rate.unitType === "hourly" ? "hourly" : "flat",
        cost: moneyText(rate.cost),
        hours: "",
        description: rate.description,
        picks: [],
      };

export const sameLaborValues = (a: LaborValues, b: LaborValues) =>
  JSON.stringify({ ...a, start: a.start?.getTime(), end: a.end?.getTime() }) === JSON.stringify({ ...b, start: b.start?.getTime(), end: b.end?.getTime() });

/** The price strategy field's values for a line — or, without one, for the original pricing. */
export function pricingValuesOf(line: LaborLine | null | undefined, original: LinePricing): PriceStrategyValues {
  const pricing: LinePricing =
    line != null
      ? {
          strategy: line.priceStrategy ?? "manual",
          price: line.basePrice ?? line.price,
          fixedMarkup: line.fixedMarkup,
          percentMarkup: line.percentMarkup,
        }
      : original;
  return {
    strategy: pricing.strategy,
    price: moneyText(pricing.price),
    fixedMarkup: moneyText(pricing.fixedMarkup),
    percentMarkup: moneyText(pricing.percentMarkup),
  };
}

/** The field's text values as numbers. A blank Manual price counts as $0.00. */
export const linePricingOf = (values: PriceStrategyValues): LinePricing => ({
  strategy: values.strategy,
  price: numberOf(values.price) || 0,
  fixedMarkup: isBlank(values.fixedMarkup) ? undefined : numberOf(values.fixedMarkup),
  percentMarkup: isBlank(values.percentMarkup) ? undefined : numberOf(values.percentMarkup),
});

/** Every step of the line's price, read off the inputs. */
export const laborStepsOf = (values: LaborValues, pricing: PriceStrategyValues, rate: LaborItem, overrides: LaborOverrides): PriceSteps =>
  laborPriceSteps(linePricingOf(pricing), numberOf(values.cost) || 0, rate, overrides, sortPicks(values.picks, rate.modifiers));

/** The line the inputs describe. */
export const laborLineOf = (values: LaborValues, pricing: PriceStrategyValues, rate: LaborItem, overrides: LaborOverrides): LaborLine => {
  const linePricing = linePricingOf(pricing);
  return {
    type: values.type,
    subtypeId: values.subtypeId,
    cost: isBlank(values.cost) ? null : numberOf(values.cost),
    price: laborStepsOf(values, pricing, rate, overrides).final,
    priceStrategy: linePricing.strategy,
    basePrice: linePricing.price,
    fixedMarkup: linePricing.fixedMarkup,
    percentMarkup: linePricing.percentMarkup,
    modifierPicks: sortPicks(values.picks, rate.modifiers),
    hours: values.type === "hourly" ? numberOf(values.hours) : undefined,
    serviceStart: isoOf(values.start),
    serviceEnd: isoOf(values.multiDay ? values.end : values.start),
    equipmentId: values.equipmentId,
    technicianId: values.technicianId,
    description: values.description.trim(),
  };
};

/** What blocks each group of inputs from saving. Cost and the Manual price are optional. */
export function laborProblems(values: LaborValues, pricing?: PriceStrategyState) {
  const hourly = values.type === "hourly";
  const missingDates = values.start == null || (values.multiDay && values.end == null);
  const check = pricing?.check;
  const pricingBlocks =
    canViewJobFinancials() && check != null && (check.missingMarkup || check.negativePrice || check.percentTooHigh || check.percentTooLow);
  const missingHours = hourly && isBlank(values.hours);
  const zeroHours = hourly && !missingHours && numberOf(values.hours) <= 0;
  return {
    missingDates,
    missingHours,
    zeroHours,
    work: missingDates || missingHours || zeroHours,
    pricing: pricingBlocks,
  };
}

/** The "Price strategy" caption copy per source. */
const SOURCE_TEXT: Record<PriceSource, string> = {
  item: "From the pricebook item",
  itemAndGeneral: "From the pricebook item and the client's override",
  itemOverride: "From the client's override for this item",
  typed: "Price typed by hand",
  changed: "Changed on this line",
};

// Compares CALENDAR days — a typed date can carry a time of day (Chrono
// parses "11/14/2026" to noon), which would make it "after" the same day.
const dayNumber = (date: Date) => date.getFullYear() * 10000 + date.getMonth() * 100 + date.getDate();

interface FieldsProps {
  job: Job;
  values: LaborValues;
  set: (patch: Partial<LaborValues>) => void;
  /** The submit button was pressed — the missing-value errors show. */
  showErrors: boolean;
}

/**
 * The "Work" module (Figma 3434-32896, 2026-12-24): Service date (or dates,
 * for a multi-day job), Type and — Hourly only — Hours, right below the Type
 * that shows it.
 */
export function LaborWorkFields({
  job,
  values,
  set,
  showErrors,
  mobile,
  breakpoint,
  nameField,
  subtypeField,
}: FieldsProps & {
  mobile: boolean;
  breakpoint?: Breakpoint;
  /** The custom line's Name — first in the module. */
  nameField?: ReactNode;
  /** The Subtype field — right after Name, so first on a pricebook line (Daniel 2026-12-25: production keeps it at the top). */
  subtypeField?: ReactNode;
}) {
  // The 0 error is a SNAPSHOT taken when Hours loses the focus: typing never
  // shows, hides or updates it; the next focus loss re-checks (the DS focus-loss rule).
  const [hoursZeroShown, setHoursZeroShown] = useState(false);
  const scheduled = dayOf(job.scheduledFor);
  // "Help text hides when a user changes pre-selected date(s)." Only Start
  // is pre-selected — End starts empty.
  const preselected = scheduled != null && values.start != null && dayNumber(values.start) === dayNumber(scheduled);
  // End must be after Start: the earliest End is the day after Start.
  const dayAfterStart =
    values.start != null ? new Date(values.start.getFullYear(), values.start.getMonth(), values.start.getDate() + 1) : undefined;
  const helpText = preselected ? 'Pre-selected based on "Scheduled for" date' : undefined;
  const problems = laborProblems(values);
  const missing = showErrors && problems.missingDates;

  return (
    <>
      {nameField}
      {subtypeField}

      {/* The date input + the "Multi-day job" checkbox, 12px apart (the
          node's "Service Date" frame). */}
      <div className={styles.serviceDate}>
        {values.multiDay ? (
          <Input label="Service dates" helpText={helpText}>
            <InputGroup isValid={!missing}>
              <DateField
                value={values.start}
                onDateChange={(start) =>
                  // A Start on or after End moves End to the day after Start
                  // (End must be later — Daniel, 2026-11-14).
                  set({
                    start,
                    end:
                      start != null && values.end != null && dayNumber(start) >= dayNumber(values.end)
                        ? new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1)
                        : values.end,
                  })
                }
                placeholder="Start date"
                pickerLabel="Start date"
                formatValue={mobile ? formatCompactDate : undefined}
                breakpoint={breakpoint}
              />
              <DateField
                value={values.end}
                onDateChange={(end) => {
                  // A TYPED End on or before Start is dropped — the picker
                  // already disables those days, typing skips the picker.
                  if (end != null && values.start != null && dayNumber(end) <= dayNumber(values.start)) return;
                  set({ end });
                }}
                minDate={dayAfterStart}
                placeholder="End date"
                pickerLabel="End date"
                formatValue={mobile ? formatCompactDate : undefined}
                breakpoint={breakpoint}
              />
            </InputGroup>
          </Input>
        ) : (
          <Input label="Service date" helpText={helpText}>
            <DateField value={values.start} onDateChange={(start) => set({ start, end: start })} isValid={!missing} breakpoint={breakpoint} />
          </Input>
        )}
        <CheckboxItem
          label="Multi-day service"
          checked={values.multiDay}
          // On: End starts empty. Off: one date again.
          onChange={(event) => set({ multiDay: event.target.checked, end: event.target.checked ? null : values.start })}
        />
      </div>

      <Input label="Type">
        <RadioGroup orientation="horizontal" value={values.type} onChange={(type) => set({ type: type as LaborLine["type"] })}>
          <RadioItem value="hourly" label="Hourly" />
          <RadioItem value="flat" label="Flat" />
        </RadioGroup>
      </Input>

      {values.type === "hourly" && (
        <NumberInput
          label="Hours"
          value={values.hours}
          onChange={(hours) => set({ hours })}
          onBlur={() => setHoursZeroShown(problems.zeroHours)}
          // "0 Value — validates when the field loses the focus"; "Missing value —
          // validates when submitting the form" (Figma 3479-48968, 2026-12-25).
          isValid={!(hoursZeroShown || (showErrors && (problems.zeroHours || problems.missingHours)))}
          errorMessage={hoursZeroShown || problems.zeroHours ? "Must be greater than 0" : undefined}
          helpText={hoursHelpText(job)}
        />
      )}
    </>
  );
}

/**
 * The Subtype field. It sits FIRST in the "Work" module (Daniel, 2026-12-25:
 * production keeps Subtype at the top of the form and customers are used to
 * it). On a Finalized line the Work module is read-only, so it moves to Details.
 */
export function LaborSubtypeField({
  values,
  set,
  showErrors,
  mobile,
  hasSubtypes = true,
  rate,
  onOpenRate,
}: Omit<FieldsProps, "job"> & {
  mobile: boolean;
  /** False: the company does not use subtypes, so the field is not drawn. */
  hasSubtypes?: boolean;
  /** The pricebook rate — what the Subtype help text compares with. */
  rate: LaborItem;
  /** "Edit pricebook" in the Subtype help text — opens the rate's side panel. */
  onOpenRate?: () => void;
}) {
  // "Shows up when the pricebook item has a subtype and it differs from the
  // line-item. Clearing the subtype counts."
  const subtypeMismatch = rate.subtypeId != null && values.subtypeId !== rate.subtypeId;
  return (
    <SubtypeField
      subtypes={hasSubtypes ? LABOR_SUBTYPES : []}
      required={COMPANY.requireSubtypes}
      value={values.subtypeId}
      onChange={(subtypeId) => set({ subtypeId })}
      showErrors={showErrors}
      mobile={mobile}
      helpText={subtypeMismatch ? costMismatchHelp(onOpenRate, hasPermission("pricebook", "edit", "full")) : undefined}
      helpTextStatus="info"
    />
  );
}

/**
 * The "Details" module (Figma 3434-32896): the Equipment + Technician
 * attribution and the Description — plus Subtype on a Finalized line only.
 */
export function LaborDetailsFields({
  subtypeField,
  attribution,
  description,
}: {
  /** Only on a Finalized line — elsewhere Subtype is in the Work module. */
  subtypeField?: ReactNode;
  /** Equipment + Technician attribution. */
  attribution?: ReactNode;
  /** The Description input — last. */
  description?: ReactNode;
}) {
  return (
    <>
      {subtypeField}
      {attribution}
      {description}
    </>
  );
}

interface PricingFieldsProps extends Omit<FieldsProps, "job"> {
  /** The pricebook rate — what the Cost help text and the captions compare with. */
  rate: LaborItem;
  /** The "Price strategy" field's state (the owner's `usePriceStrategy`). */
  pricing: PriceStrategyState;
  /** The client's overrides for this rate. */
  overrides: LaborOverrides;
  /** "Reset" in the caption: put the original pricing back. */
  onResetPricing: () => void;
  /** The picks the rate no longer has — the Modifiers banner. */
  removedPicks: LineModifierPick[];
  mobile: boolean;
  /** "Edit pricebook" in the Cost help text — opens the rate's side panel. */
  onOpenRate?: () => void;
}

/** The \"Pricing\" module: Cost + Price strategy + Modifiers + Price breakdown (last, as the total). */
export function LaborPricingFields({
  rate,
  values,
  set,
  showErrors,
  pricing,
  overrides,
  onResetPricing,
  removedPicks,
  mobile,
  onOpenRate,
}: PricingFieldsProps) {
  const hourly = values.type === "hourly";
  // A cleared cost counts as "doesn't match"; changing it back hides it.
  const costMismatch = isBlank(values.cost) || numberOf(values.cost) !== rate.cost;
  const steps = laborStepsOf(values, pricing.values, rate, overrides);
  const linePricing = linePricingOf(pricing.values);

  // Hidden when the user cannot view job financials (Demo setting "View
  // financials", production `cannot_view_job_financials`): the money inputs
  // are not drawn, so they cannot block the save either. Modifiers stay,
  // without their prices; Hours stays.
  const financials = canViewJobFinancials();
  const fullView = hasPermission("pricebook", "view", "full");
  const canEdit = hasPermission("pricebook", "edit", "full");

  const changed = steps.source === "typed" || steps.source === "changed";
  const caption = (
    <>
      {SOURCE_TEXT[steps.source]}
      {changed && fullView && (
        <>
          {TEXT_SEPARATOR}
          <button type="button" className={styles.inlineLink} onClick={onResetPricing}>
            Reset
          </button>
        </>
      )}
    </>
  );

  return (
    <>
      {financials && (
        <MoneyInput
          label="Cost"
          labelCondition="optional"
          value={values.cost}
          onChange={(cost) => set({ cost })}
          onBlur={pricing.judge}
          perHour={hourly}
          helpText={costMismatch ? costMismatchHelp(onOpenRate, canEdit) : undefined}
          helpTextStatus="info"
        />
      )}

      {financials && (
        <PriceStrategyField
          state={pricing}
          showErrors={showErrors}
          perHour={hourly}
          caption={caption}
          captionStatus={changed ? "info" : "neutral"}
          priceOptional
        />
      )}

      <LineModifiersModule
        modifiers={rate.modifiers ?? []}
        picks={values.picks}
        onChange={(picks) => set({ picks })}
        removed={removedPicks}
        noun="labor rate"
        showPrices={financials}
        mobile={mobile}
      />

      {financials && (
        <PriceBreakdownModule
          pricing={linePricing}
          steps={steps}
          cost={numberOf(values.cost) || 0}
          rate={rate}
          overrides={overrides}
          hourly={hourly}
          fullView={fullView}
          pluralNoun="labor rates"
        />
      )}
    </>
  );
}

/**
 * The CUSTOM line's "Pricing" module (Figma 3507-52798): Cost and Price
 * strategy only — no caption, no Modifiers, no Price breakdown. The caller
 * leaves the module out when the user cannot view job financials.
 */
export function LaborCustomPricingFields({
  values,
  set,
  showErrors,
  pricing,
}: Omit<FieldsProps, "job"> & { pricing: PriceStrategyState }) {
  const hourly = values.type === "hourly";
  return (
    <>
      <MoneyInput
        label="Cost"
        labelCondition="optional"
        value={values.cost}
        onChange={(cost) => set({ cost })}
        onBlur={pricing.judge}
        perHour={hourly}
      />
      <PriceStrategyField state={pricing} showErrors={showErrors} perHour={hourly} priceOptional />
    </>
  );
}
