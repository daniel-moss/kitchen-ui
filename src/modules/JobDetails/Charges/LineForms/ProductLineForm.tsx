import { useEffect, useRef, useState } from "react";

import ValueDisplay from "../../../../components/ValueDisplay/ValueDisplay";
import ValueDisplayGroup from "../../../../components/ValueDisplay/ValueDisplayGroup";
import { canViewJobFinancials, COMPANY, inventoryLocationOf, PRODUCT_SUBTYPES } from "../../../../data/db";
import { locationTitle } from "../../../Product/NewProductForm/InventoryLevelsField";
import { SubtypeField } from "../../../shared/pricebookFields";
import { formatAmount } from "../lineDisplay";

import type { Job, ProductItem, ProductLine } from "../../../../data/db";
import useIsDesktop, { Breakpoint } from "../../../../hooks/useIsDesktop";
import { joinWithSeparator } from "../../../../utils/textSeparator";

import { AttributionFields, DescriptionInput, LineFormDialog, scrollToFirstError, useAttributionBlocked } from "./lineFormParts";
import { ProductGeneralFields, productLineOf, ProductPricingFields, productProblems, ProductValues, productValuesOf } from "./productFields";

// The PRODUCT line item form (Figma 27831-59168, "Edit" section): every input in
// one dialog. The picked pricebook product is only the TEMPLATE: every value is
// copied in. The title is the product's name with "Manufacturer · Part #" as the
// caption; the inputs and their rules live in ./productFields.

export interface ProductLineFormProps {
  open: boolean;
  onClose: () => void;
  job: Job;
  /** The pricebook product — the template of a new line, the source of an edited one. */
  product: ProductItem;
  /** An existing line — the form opens on its values and the button reads "Save". */
  line?: ProductLine | null;
  onSubmit: (line: ProductLine) => void;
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

export default function ProductLineForm({
  open,
  onClose,
  job,
  product,
  line,
  onSubmit,
  onDelete,
  hasSubtypes = true,
  finalized: finalizedProp = false,
  breakpoint = "auto",
}: ProductLineFormProps) {
  const finalized = finalizedProp && line != null;
  const financials = canViewJobFinancials();
  const mobile = !useIsDesktop(breakpoint);
  const [initial, setInitial] = useState<ProductValues>(() => productValuesOf(product, line));
  const [values, setValues] = useState<ProductValues>(initial);
  const [costChanged, setCostChanged] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  // A picked piece that would join the job while missing required fields blocks the save.
  const blocked = useAttributionBlocked(job);
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const next = productValuesOf(product, line);
    setInitial(next);
    setValues(next);
    setCostChanged(false);
    setShowErrors(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const set = (patch: Partial<ProductValues>) => setValues((previous) => ({ ...previous, ...patch }));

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
    const problems = productProblems(product, values);
    if (problems.general || problems.pricing || blocked(values.equipmentId)) {
      setShowErrors(true);
      requestAnimationFrame(() => scrollToFirstError(bodyRef.current));
      return;
    }
    onSubmit(productLineOf(product, values));
    onClose();
  };

  return (
    <LineFormDialog
      open={open}
      onClose={onClose}
      title={product.name}
      caption={joinWithSeparator(product.manufacturer || "No Manufacturer", product.partNumber || "No Part #")}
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
            {line!.inventoryLocationId != null && (
              <ValueDisplay label="Inventory location" value={(() => {
                const location = inventoryLocationOf(line!.inventoryLocationId);
                return location != null ? locationTitle(location) : undefined;
              })()} />
            )}
            {financials && <ValueDisplay label="Cost" value={formatAmount(line!.cost)} />}
            {financials && <ValueDisplay label="Price" value={formatAmount(line!.price)} />}
            <ValueDisplay label="Quantity" value={String(line!.quantity)} />
          </ValueDisplayGroup>
          <SubtypeField
            subtypes={hasSubtypes ? PRODUCT_SUBTYPES : []}
            required={COMPANY.requireSubtypes}
            value={values.subtypeId}
            onChange={(subtypeId) => set({ subtypeId })}
            showErrors={showErrors}
            mobile={mobile}
          />
        </>
      ) : (
        <>
          <ProductGeneralFields product={product} values={values} set={set} showErrors={showErrors} mobile={mobile} hasSubtypes={hasSubtypes} />

          <ProductPricingFields
            product={product}
            line={line}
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
