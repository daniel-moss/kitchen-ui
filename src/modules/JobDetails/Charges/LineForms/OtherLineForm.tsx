import { useEffect, useRef, useState } from "react";

import ValueDisplay from "../../../../components/ValueDisplay/ValueDisplay";
import ValueDisplayGroup from "../../../../components/ValueDisplay/ValueDisplayGroup";
import { canViewJobFinancials } from "../../../../data/db";
import { formatAmount } from "../lineDisplay";

import type { ChargeItem, Job, OtherLine } from "../../../../data/db";
import useIsDesktop, { Breakpoint } from "../../../../hooks/useIsDesktop";

import { AttributionFields, DescriptionInput, LineFormDialog, scrollToFirstError, useAttributionBlocked } from "./lineFormParts";
import { OtherGeneralFields, otherLineOf, OtherPricingFields, otherProblems, OtherValues, otherValuesOf } from "./otherFields";

// The OTHER CHARGE line item form (Figma 27937-65412, "Edit" section): every
// input in one dialog. The picked pricebook charge is only the TEMPLATE. The
// inputs and their rules live in ./otherFields.

export interface OtherLineFormProps {
  open: boolean;
  onClose: () => void;
  job: Job;
  /** The pricebook charge — the template of a new line, the source of an edited one. */
  charge: ChargeItem;
  /** An existing line — the form opens on its values and the button reads "Save". */
  line?: OtherLine | null;
  onSubmit: (line: OtherLine) => void;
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

export default function OtherLineForm({
  open,
  onClose,
  job,
  charge,
  line,
  onSubmit,
  onDelete,
  hasSubtypes = true,
  finalized: finalizedProp = false,
  breakpoint = "auto",
}: OtherLineFormProps) {
  const finalized = finalizedProp && line != null;
  const financials = canViewJobFinancials();
  const mobile = !useIsDesktop(breakpoint);
  const [initial, setInitial] = useState<OtherValues>(() => otherValuesOf(charge, line));
  const [values, setValues] = useState<OtherValues>(initial);
  const [costChanged, setCostChanged] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  // A picked piece that would join the job while missing required fields blocks the save.
  const blocked = useAttributionBlocked(job);
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const next = otherValuesOf(charge, line);
    setInitial(next);
    setValues(next);
    setCostChanged(false);
    setShowErrors(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const set = (patch: Partial<OtherValues>) => setValues((previous) => ({ ...previous, ...patch }));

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
    if (otherProblems(values).pricing || blocked(values.equipmentId)) {
      setShowErrors(true);
      requestAnimationFrame(() => scrollToFirstError(bodyRef.current));
      return;
    }
    onSubmit(otherLineOf(values));
    onClose();
  };

  return (
    <LineFormDialog
      open={open}
      onClose={onClose}
      title={charge.name}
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
            {financials && <ValueDisplay label="Cost" value={formatAmount(line!.cost)} />}
            {financials && <ValueDisplay label="Price" value={formatAmount(line!.price)} />}
            <ValueDisplay label="Quantity" value={String(line!.quantity)} />
          </ValueDisplayGroup>
          <OtherGeneralFields values={values} set={set} showErrors={showErrors} mobile={mobile} hasSubtypes={hasSubtypes} />
        </>
      ) : (
        <>
          <OtherGeneralFields values={values} set={set} showErrors={showErrors} mobile={mobile} hasSubtypes={hasSubtypes} />

          <OtherPricingFields
            charge={charge}
            values={values}
            set={set}
            showErrors={showErrors}
            costChanged={costChanged}
            onCostChanged={() => setCostChanged(true)}
          />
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
