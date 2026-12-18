import DisplayModule from "../../../../components/DisplayModule/DisplayModule";
import IconButton from "../../../../components/IconButton/IconButton";
import ValueDisplay from "../../../../components/ValueDisplay/ValueDisplay";
import ValueDisplayGroup from "../../../../components/ValueDisplay/ValueDisplayGroup";
import { TaxRateItem } from "../../../../data/db";
import { formatPercent } from "../../NewTaxRateForm/PercentageField";

// The Tax rate panel's "General" module (the SHARED module, Figma "↳ Shared
// Modules" → General, the Tax Rate frame 3373-44278): Name and Percentage
// ("10.00%", two to three decimals). A tax rate has no subtype, so that row is
// not drawn (Daniel, 2026-11-23).

interface GeneralModuleProps {
  rate: TaxRateItem;
  onEdit: () => void;
  /** Hidden while the rate is inactive, or without the edit permission. */
  canEdit?: boolean;
  isLoading?: boolean;
}

export default function GeneralModule({ rate, onEdit, canEdit = true, isLoading = false }: GeneralModuleProps) {
  return (
    <DisplayModule
      title="General"
      slotRight={
        isLoading || !canEdit ? undefined : (
          <IconButton icon="pen" variant="ghost" size="md" aria-label="Edit general" onClick={onEdit} />
        )
      }
      content={
        <ValueDisplayGroup>
          <ValueDisplay label="Name" value={rate.name} isLoading={isLoading} />
          <ValueDisplay label="Percentage" value={formatPercent(rate.rate)} isLoading={isLoading} />
        </ValueDisplayGroup>
      }
    />
  );
}
