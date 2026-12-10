import AvatarVendor from "../../components/Avatar/AvatarVendor";
import GroupLabel from "../../components/GroupLabel/GroupLabel";
import { Icon } from "../../components/Icon/Icon";
import MenuItem from "../../components/Menu/MenuItem";
import SelectListFooter from "../../components/SelectList/SelectListFooter";
import { Vendor } from "../../data/db/types";

import ActiveInactiveList, { ActiveInactivePresentation } from "./ActiveInactiveList";

// The "Vendors" picker — THE one build of the vendor SelectList (Figma file
// XBFKW2ThcuVxPbQQHw1XY2, 13031-18790). Same rule set as Locations and
// Clients (ActiveInactiveList).
//
// - Vendors A→Z; row = name + billing address, the vendor avatar. Plain
//   rows — Daniel made no template for vendors on purpose (rarely used).
// - Inactive vendors show under an "Inactive" group, disabled, only when no
//   active vendor exists or matches the search.
// - `excludeIds` leaves out vendors the caller already has (a product's
//   vendor costs: the vendor + product pair is unique).

/** "Main street 123, Suite 45, San Francisco, CA 98765" — the row caption. */
export const vendorAddress = (vendor: Vendor) => {
  const cityLine = [vendor.billingState, vendor.billingPostalCode].filter(Boolean).join(" ");
  const parts = [vendor.billingStreet, vendor.billingUnit, vendor.billingCity, cityLine].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : undefined;
};

interface VendorsSelectListProps {
  presentation: ActiveInactivePresentation;
  mobile: boolean;
  vendors: Vendor[];
  /** Active vendors to leave out (already picked). */
  excludeIds?: Iterable<string>;
  /** The "Add vendor" footer action. Undefined = no create permission. */
  onAdd?: () => void;
  onPick: (vendor: Vendor) => void;
}

export default function VendorsSelectList({
  presentation,
  mobile,
  vendors,
  excludeIds = [],
  onAdd,
  onPick,
}: VendorsSelectListProps) {
  const excluded = new Set(excludeIds);
  const sorted = [...vendors].sort((a, b) => a.name.localeCompare(b.name));
  const option = (vendor: Vendor) => ({
    id: vendor.id,
    label: vendor.name,
    caption: vendorAddress(vendor),
    avatar: <AvatarVendor size="xl" />,
    searchText: vendor.name,
  });

  return (
    <ActiveInactiveList
      presentation={presentation}
      mobile={mobile}
      title="Vendors"
      searchPlaceholder="Vendor..."
      noun="vendors"
      noPermissionSuffix=". Ask an admin to add a vendor."
      groups={[
        {
          key: "active",
          isActive: true,
          options: sorted.filter((v) => v.isActive && !excluded.has(v.id)).map(option),
        },
        {
          key: "inactive",
          isActive: false,
          label: <GroupLabel variant="primary" label="Inactive" />,
          options: sorted.filter((v) => !v.isActive).map(option),
        },
      ]}
      onPick={(id) => {
        const vendor = vendors.find((row) => row.id === id);
        if (vendor) onPick(vendor);
      }}
      footer={
        onAdd ? (
          <SelectListFooter>
            <MenuItem label="Add vendor" slotLeft={<Icon icon="plus" pack="regular" size={14} container="square" />} onClick={onAdd} />
          </SelectListFooter>
        ) : undefined
      }
    />
  );
}
