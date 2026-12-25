import { useEffect, useMemo, useRef, useState } from "react";

import AvatarLaborRate from "../../../../components/Avatar/AvatarLaborRate";
import FormModule from "../../../../components/FormModule/FormModule";
import FormModuleGroup from "../../../../components/FormModule/FormModuleGroup";
import ValueDisplay from "../../../../components/ValueDisplay/ValueDisplay";
import ValueDisplayGroup from "../../../../components/ValueDisplay/ValueDisplayGroup";
import { canViewJobFinancials, clientOfJob, hasPermission, laborOverridesOf, originalLaborPricing, splitRemovedPicks } from "../../../../data/db";
import type { Job, LaborItem, LaborLine, LineModifierPick } from "../../../../data/db";
import useIsDesktop, { Breakpoint } from "../../../../hooks/useIsDesktop";
import { numberOf } from "../../../Product/NewProductForm/productRules";
import { NameField } from "../../../shared/pricebookFields";
import { usePriceStrategy } from "../../../shared/PriceStrategyField";

import {
  LaborCustomPricingFields,
  LaborDetailsFields,
  LaborSubtypeField,
  laborLineOf,
  LaborPricingFields,
  laborStepsOf,
  linePricingOf,
  LaborWorkFields,
  laborProblems,
  LaborValues,
  laborValuesOf,
  pricingValuesOf,
  sameLaborValues,
} from "./laborFields";
import { formatAmount, laborPriceDetails, modifierRows, serviceDates } from "../lineDisplay";
import { AttributionFields, DescriptionInput, LineFormDialog, scrollToFirstError, useAttributionBlocked } from "./lineFormParts";
import PriceBreakdownModule from "./PriceBreakdownModule";

// The LABOR RATE line item form (Figma "Pricebook · Next" → Labor Rate → Job,
// 3434-35357, re-ordered 2026-12-24): the rate's avatar + name in the
// header, three FormModules — Work (Service date, Type, Hours), Pricing
// (Cost, Price strategy, Modifiers, Price breakdown) and Details (Subtype,
// Equipment / Technician attribution, Description) — and "Add labor rate"
// ("Save" on an edit).
// `custom` (Figma "Custom" frames, 2026-12-24) is the form "Add custom labor
// rate" opens: the header reads "Labor rate", Work starts with Name, Pricing
// is Cost + Price strategy only, and the button is "Add custom labor rate".
// The caller decides what the name links to (a matching labor rate, or a new
// Review one) — see ChargesSegment.
// A picked pricebook rate is only the TEMPLATE: every value is copied in and
// can be changed. The inputs and their rules live in ./laborFields; the price
// math in `data/db/linePricing.ts`.

export interface LaborLineFormProps {
  open: boolean;
  onClose: () => void;
  job: Job;
  /** The pricebook rate — the template of a new line, the source of an edited one. */
  rate: LaborItem;
  /** An existing line — the form opens on its values and the button reads "Save". */
  line?: LaborLine | null;
  /** The line, and — on a custom line — the typed Name. */
  onSubmit: (line: LaborLine, name: string) => void;
  /**
   * The CUSTOM line form: no pricebook rate behind it (pass
   * `customLaborTemplate()` as `rate` for a new one). Adds Name, drops the
   * pricebook comparisons, Modifiers and Price breakdown.
   */
  custom?: boolean;
  /** A custom line's saved name — what Name opens with on an edit. */
  customName?: string;
  /** Adds a Delete to the footer (Concept 4 — its card has no other way). */
  onDelete?: () => void;
  /** "Edit pricebook" in the Cost / Subtype help text — opens the rate's side panel. */
  onOpenRate?: () => void;
  /** False: the company does not use subtypes. Default true. */
  hasSubtypes?: boolean;
  /**
   * An existing line on a FINALIZED job (Figma "Pricebook · Next" → Labor
   * Rate → Job → "Finalized", 3536-5241): Work and Pricing are shown as
   * ValueDisplays, and only the Details module — Subtype, Equipment /
   * Technician attribution, Description — can change. Needs `line`.
   */
  finalized?: boolean;
  breakpoint?: Breakpoint;
}

export default function LaborLineForm({
  open,
  onClose,
  job,
  rate,
  line,
  onSubmit,
  onDelete,
  onOpenRate,
  custom = false,
  customName = "",
  hasSubtypes = true,
  finalized: finalizedProp = false,
  breakpoint = "auto",
}: LaborLineFormProps) {
  const finalized = finalizedProp && line != null;
  const mobile = !useIsDesktop(breakpoint);
  // The client's overrides and the pricing a new line (or "Reset") starts
  // from. A custom line has no pricebook item, so no client override applies.
  const overrides = useMemo(() => (custom ? {} : laborOverridesOf(clientOfJob(job).id, rate)), [custom, job, rate]);
  const original = useMemo(() => pricingValuesOf(null, originalLaborPricing(rate, overrides)), [rate, overrides]);

  // Opening drops the picks the rate no longer has; the banner names them.
  const open$ = () => {
    const values = laborValuesOf(job, rate, line);
    const { kept, removed } = splitRemovedPicks(values.picks, rate.modifiers);
    const pricing = pricingValuesOf(line, originalLaborPricing(rate, overrides));
    // A NEW custom line opens with both money fields empty (placeholder 0.00).
    if (custom && line == null) return { values: { ...values, cost: "", picks: kept }, removed, pricing: { ...pricing, price: "" }, name: "" };
    return { values: { ...values, picks: kept }, removed, pricing, name: customName };
  };
  const [initial, setInitial] = useState(open$);
  const [values, setValues] = useState<LaborValues>(initial.values);
  const [removed, setRemoved] = useState<LineModifierPick[]>(initial.removed);
  const [name, setName] = useState(initial.name);
  const pricing = usePriceStrategy(numberOf(values.cost) || 0, initial.pricing);
  const [showErrors, setShowErrors] = useState(false);
  // A picked piece that would join the job while missing required fields blocks the save.
  const blocked = useAttributionBlocked(job);
  const bodyRef = useRef<HTMLDivElement>(null);

  // Every open starts over — from the line, or from the rate as a template.
  useEffect(() => {
    if (!open) return;
    const next = open$();
    setInitial(next);
    setValues(next.values);
    setRemoved(next.removed);
    setName(next.name);
    pricing.reset(next.pricing);
    setShowErrors(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const set = (patch: Partial<LaborValues>) => setValues((previous) => ({ ...previous, ...patch }));
  const dirty =
    !sameLaborValues(values, initial.values) || JSON.stringify(pricing.values) !== JSON.stringify(initial.pricing) || name !== initial.name;
  const missingName = custom && name.trim() === "";

  const submit = () => {
    // Finalized: only the Details values change; the rest of the line stays as it was billed.
    if (finalized) {
      if (blocked(values.equipmentId)) {
        setShowErrors(true);
        requestAnimationFrame(() => scrollToFirstError(bodyRef.current));
        return;
      }
      onSubmit(
        {
          ...line!,
          subtypeId: values.subtypeId,
          equipmentId: values.equipmentId,
          technicianId: values.technicianId,
          description: values.description.trim(),
        },
        custom ? customName : rate.name,
      );
      onClose();
      return;
    }
    pricing.judge();
    const problems = laborProblems(values, pricing);
    if (missingName || problems.work || problems.pricing || blocked(values.equipmentId)) {
      setShowErrors(true);
      requestAnimationFrame(() => scrollToFirstError(bodyRef.current));
      return;
    }
    onSubmit(laborLineOf(values, pricing.values, rate, overrides), custom ? name.trim() : rate.name);
    onClose();
  };

  // Subtype is the first field of "Work" (Daniel, 2026-12-25 — production
  // keeps it at the top); a Finalized line's Work is read-only, so there it
  // stays editable in Details.
  const subtypeField = (
    <LaborSubtypeField
      values={values}
      set={set}
      showErrors={showErrors}
      mobile={mobile}
      hasSubtypes={hasSubtypes}
      rate={rate}
      onOpenRate={onOpenRate}
    />
  );

  return (
    <LineFormDialog
      open={open}
      onClose={onClose}
      title={custom ? "Labor rate" : rate.name}
      avatar={<AvatarLaborRate size="xl" />}
      addLabel={custom ? "Add custom labor rate" : "Add labor rate"}
      isEdit={line != null}
      dirty={dirty}
      onSubmit={submit}
      onDelete={onDelete}
      breakpoint={breakpoint}
      bodyRef={bodyRef}
    >
      <FormModuleGroup>
        {finalized && <FinalizedLaborModules line={line!} rate={rate} custom={custom} name={customName} overrides={overrides} pricing={pricing.values} values={values} />}

        {!finalized && (
        <FormModule title="Work">
          <LaborWorkFields
            job={job}
            values={values}
            set={set}
            showErrors={showErrors}
            mobile={mobile}
            breakpoint={breakpoint}
            nameField={custom ? <NameField value={name} onChange={setName} showErrors={showErrors} /> : undefined}
            subtypeField={subtypeField}
          />
        </FormModule>
        )}

        {/* Custom: Cost + Price strategy, and no module without "View financials". */}
        {!finalized && custom && canViewJobFinancials() && (
          <FormModule title="Pricing">
            <LaborCustomPricingFields values={values} set={set} showErrors={showErrors} pricing={pricing} />
          </FormModule>
        )}

        {/* "View financials" OFF leaves only Modifiers here — no module when the rate has none. */}
        {!finalized && !custom && (canViewJobFinancials() || (rate.modifiers ?? []).length > 0) && (
          <FormModule title="Pricing">
            <LaborPricingFields
              rate={rate}
              values={values}
              set={set}
              showErrors={showErrors}
              pricing={pricing}
              overrides={overrides}
              onResetPricing={() => pricing.reset(original)}
              removedPicks={removed}
              mobile={mobile}
              onOpenRate={onOpenRate}
            />
          </FormModule>
        )}

        <FormModule title="Details">
          <LaborDetailsFields
            subtypeField={finalized ? subtypeField : undefined}
            attribution={
              <AttributionFields
                job={job}
                showErrors={showErrors}
                equipmentId={values.equipmentId}
                onEquipmentChange={(equipmentId) => set({ equipmentId })}
                technicianId={values.technicianId}
                onTechnicianChange={(technicianId) => set({ technicianId })}
                mobile={mobile}
              />
            }
            description={<DescriptionInput value={values.description} onChange={(description) => set({ description })} />}
          />
        </FormModule>
      </FormModuleGroup>
    </LineFormDialog>
  );
}

/**
 * The locked part of a Finalized line (Figma 3536-5241): the Work and Pricing
 * modules as ValueDisplayGroups — Work: Service date(s), Type, Hours; Pricing:
 * Cost, Price strategy, Price, the picked modifiers, then the Price breakdown.
 * "View financials" OFF leaves the modifiers alone (option only, "Yes"), and
 * no Pricing module when none was picked.
 */
function FinalizedLaborModules({
  line,
  rate,
  custom,
  name,
  overrides,
  pricing,
  values,
}: {
  line: LaborLine;
  rate: LaborItem;
  custom: boolean;
  name: string;
  overrides: ReturnType<typeof laborOverridesOf>;
  pricing: ReturnType<typeof usePriceStrategy>["values"];
  values: LaborValues;
}) {
  const financials = canViewJobFinancials();
  const hourly = line.type === "hourly";
  const perHour = (n: number | null | undefined) => (n == null ? undefined : `${formatAmount(n)}${hourly ? "/hr" : ""}`);
  const dates = serviceDates(line);
  const steps = laborStepsOf(values, pricing, rate, overrides);
  const picks = modifierRows(line.modifierPicks ?? [], rate, financials);
  return (
    <>
      <FormModule title="Work">
        <ValueDisplayGroup>
          {custom && <ValueDisplay label="Name" value={name} />}
          <ValueDisplay label={dates.plural ? "Service dates" : "Service date"} value={dates.text} />
          <ValueDisplay label="Type" value={hourly ? "Hourly" : "Flat"} />
          {hourly && <ValueDisplay label="Hours" value={`${line.hours} hr`} />}
        </ValueDisplayGroup>
      </FormModule>
      {(financials || picks.length > 0) && (
        <FormModule title="Pricing">
          <ValueDisplayGroup>
            {financials && <ValueDisplay label="Cost" value={perHour(line.cost)} />}
            {financials && laborPriceDetails(line, rate, overrides, financials).strategy}
            {/* The strategy's price — the breakdown below ends on the line's final price. */}
            {financials && <ValueDisplay label="Price" value={perHour(custom ? line.price : steps.base)} />}
            {picks}
          </ValueDisplayGroup>
          {financials && !custom && (
            <PriceBreakdownModule
              pricing={linePricingOf(pricing)}
              steps={steps}
              cost={line.cost ?? 0}
              rate={rate}
              overrides={overrides}
              hourly={hourly}
              fullView={hasPermission("pricebook", "view", "full")}
              pluralNoun="labor rates"
            />
          )}
        </FormModule>
      )}
    </>
  );
}
