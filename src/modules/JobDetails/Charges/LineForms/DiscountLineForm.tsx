import { useEffect, useRef, useState } from "react";

import ValueDisplay from "../../../../components/ValueDisplay/ValueDisplay";
import ValueDisplayGroup from "../../../../components/ValueDisplay/ValueDisplayGroup";
import { canViewJobFinancials } from "../../../../data/db";
import { formatAmount, negative } from "../lineDisplay";

import type { ChargeItem, DiscountLine, Job } from "../../../../data/db";
import useIsDesktop, { Breakpoint } from "../../../../hooks/useIsDesktop";

import { DiscountGeneralFields, discountLineOf, DiscountPricingFields, discountProblems, DiscountValues, discountValuesOf } from "./discountFields";
import { AttributionFields, DescriptionInput, LineFormDialog, scrollToFirstError, useAttributionBlocked } from "./lineFormParts";

// The DISCOUNT line item form (Figma 27940-66676, "Edit" section): every input
// in one dialog. The inputs and their rules live in ./discountFields.

export interface DiscountLineFormProps {
  open: boolean;
  onClose: () => void;
  job: Job;
  /** The pricebook discount — its price is NEGATIVE in the db. */
  discount: ChargeItem;
  /** An existing line — the form opens on its values and the button reads "Save". */
  line?: DiscountLine | null;
  onSubmit: (line: DiscountLine) => void;
  /** Adds a Delete to the footer (Concept 4 — its card has no other way). */
  onDelete?: () => void;
  /** False: the company does not use subtypes. Default true. */
  hasSubtypes?: boolean;
  /**
   * An existing line on a FINALIZED job (2026-12-25, after the labor rate's
   * Figma "Finalized" frame): quantity and money are shown as ValueDisplays;
   * only Subtype, Equipment / Technician attribution and Description change.
   */
  finalized?: boolean;
  breakpoint?: Breakpoint;
}

export default function DiscountLineForm({
  open,
  onClose,
  job,
  discount,
  line,
  onSubmit,
  onDelete,
  hasSubtypes = true,
  finalized: finalizedProp = false,
  breakpoint = "auto",
}: DiscountLineFormProps) {
  const finalized = finalizedProp && line != null;
  const financials = canViewJobFinancials();
  const mobile = !useIsDesktop(breakpoint);
  const [initial, setInitial] = useState<DiscountValues>(() => discountValuesOf(discount, line));
  const [values, setValues] = useState<DiscountValues>(initial);
  const [showErrors, setShowErrors] = useState(false);
  // A picked piece that would join the job while missing required fields blocks the save.
  const blocked = useAttributionBlocked(job);
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const next = discountValuesOf(discount, line);
    setInitial(next);
    setValues(next);
    setShowErrors(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const set = (patch: Partial<DiscountValues>) => setValues((previous) => ({ ...previous, ...patch }));

  const submit = () => {
    // Finalized: only the Details values change; the rest stays as it was billed.
    if (finalized) {
      if (blocked(values.equipmentId)) {
        setShowErrors(true);
        requestAnimationFrame(() => scrollToFirstError(bodyRef.current));
        return;
      }
      onSubmit({
        ...line!,
        subtypeId: values.subtypeId,
        equipmentId: values.equipmentId,
        technicianId: values.technicianId,
        description: values.description.trim(),
      });
      onClose();
      return;
    }
    if (discountProblems(values).pricing || blocked(values.equipmentId)) {
      setShowErrors(true);
      requestAnimationFrame(() => scrollToFirstError(bodyRef.current));
      return;
    }
    onSubmit(discountLineOf(values));
    onClose();
  };

  return (
    <LineFormDialog
      open={open}
      onClose={onClose}
      title={discount.name}
      isEdit={line != null}
      dirty={JSON.stringify(values) !== JSON.stringify(initial)}
      onSubmit={submit}
      onDelete={onDelete}
      breakpoint={breakpoint}
      bodyRef={bodyRef}
    >
      {finalized ? (
        <>
          <ValueDisplayGroup>
            {financials && <ValueDisplay label="Discount" value={formatAmount(negative(line!.discount))} />}
            <ValueDisplay label="Quantity" value={String(line!.quantity)} />
          </ValueDisplayGroup>
          <DiscountGeneralFields values={values} set={set} showErrors={showErrors} mobile={mobile} hasSubtypes={hasSubtypes} />
        </>
      ) : (
        <>
          <DiscountGeneralFields values={values} set={set} showErrors={showErrors} mobile={mobile} hasSubtypes={hasSubtypes} />

          <DiscountPricingFields values={values} set={set} showErrors={showErrors} />
        </>
      )}

      <AttributionFields
        job={job}
        showErrors={showErrors}
        equipmentId={values.equipmentId}
        onEquipmentChange={(equipmentId) => set({ equipmentId })}
        technicianId={values.technicianId}
        onTechnicianChange={(technicianId) => set({ technicianId })}
        mobile={mobile}
      />

      <DescriptionInput value={values.description} onChange={(description) => set({ description })} />
    </LineFormDialog>
  );
}
