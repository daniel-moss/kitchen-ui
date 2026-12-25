import Input from "../../../components/Input/Input";
import RadioGroup from "../../../components/Radio/RadioGroup";
import RadioItem from "../../../components/Radio/RadioItem";

// "Stock type" — ONE field for the "Create" form and the side panel's
// "General" edit form (Figma Product → Fields → Stock Type 3167-33088,
// Daniel + engineers 2026-12-22). The help text sits between the label and
// the options. States, strongest first:
//
//   Lock          edit form only: the product is SAVED as Inventory, so
//                 Non-inventory is disabled — for every company. It stays even
//                 when every inventory location is deactivated later.
//   No locations  no active inventory location: Non-inventory is selected and
//                 Inventory disabled (wins over the company default).
//   Warning       Inventory is picked but not saved yet (Create, or an edit of
//                 a product saved as Non-inventory): the change can't be undone.

const INVENTORY_CAPTION = "Stock is tracked at each location and updates with jobs and purchase orders";

interface StockTypeFieldProps {
  trackInventory: boolean;
  onChange: (trackInventory: boolean) => void;
  /** Edit form: the product is already saved as Inventory — the lock. */
  savedAsInventory?: boolean;
  /** No active inventory location in the company. */
  noActiveLocations?: boolean;
}

export default function StockTypeField({
  trackInventory,
  onChange,
  savedAsInventory = false,
  noActiveLocations = false,
}: StockTypeFieldProps) {
  const noLocations = noActiveLocations && !savedAsInventory;
  const help = savedAsInventory
    ? {
        text: "Inventory products can't be switched to Non-inventory. To stop tracking stock, deactivate this product and create a new one.",
        status: "info" as const,
      }
    : noLocations
      ? { text: "No active inventory locations. Contact Roopairs support.", status: "info" as const }
      : trackInventory
        ? { text: "Once saved, this product can't be switched back to Non-inventory", status: "warning" as const }
        : null;

  return (
    <Input label="Stock type" helpText={help?.text} helpTextStatus={help?.status}>
      <RadioGroup
        orientation="vertical"
        value={trackInventory ? "inventory" : "nonInventory"}
        onChange={(value) => onChange(value === "inventory")}
      >
        <RadioItem value="nonInventory" label="Non-inventory" caption="Stock isn't tracked" disabled={savedAsInventory} />
        <RadioItem value="inventory" label="Inventory" caption={INVENTORY_CAPTION} disabled={noLocations} />
      </RadioGroup>
    </Input>
  );
}
