import AvatarLaborRate from "../../components/Avatar/AvatarLaborRate";
import GroupLabel from "../../components/GroupLabel/GroupLabel";
import MenuItem from "../../components/Menu/MenuItem";
import SelectListFooter from "../../components/SelectList/SelectListFooter";
import { LaborItem } from "../../data/db";
import useIsDesktop from "../../hooks/useIsDesktop";
import { formatAmount, taxabilityOf } from "../LaborRatePanel/laborRateData";
import ActiveInactiveList from "../shared/ActiveInactiveList";
import { slot } from "../shared/helpers";

import { LaborRateSelectListProps } from "./LaborRateSelectList.types";

// The "Labor rates" SelectList (Select Lists file XBFKW2ThcuVxPbQQHw1XY2,
// 13099-15566, updated 2026-12-24) — THE list a labor rate is picked from,
// wherever one is added (a job's charges, an estimate, an invoice). It runs
// on the shared active / inactive rule set (shared/ActiveInactiveList), like
// the Locations, Clients and Vendors lists:
//
//   Dialog on desktop / drawer on mobile, titled "Labor rates". Single-select;
//   CONFIRMED labor rates only (a Review rate never shows), A → Z.
//   A row: AvatarLaborRate (no status) · name · taxability on the left, the
//   price on the right with "Cost: $…" under it — both with "/hr" on an
//   hourly rate.
//   Search ("Labor rate...") only with MORE than 8 active rates; it also
//   searches the inactive ones, which show — disabled, under "Inactive" —
//   only when no active rate matches ("No active labor rates match").
//   No active rate at all: the inactive ones under "No active labor rates".
//   Nothing at all: "No labor rates".
//   Footer: "Add custom labor rate" — only with "Pricebook Create" ≥
//   Restricted; it opens the CUSTOM labor line form. The list cannot create
//   a pricebook labor rate (Daniel, 2026-12-24). Without the permission the
//   empty captions add ". Ask an admin to add a labor rate."
//
// Picking a row hands the rate to the caller and closes the list. The caller
// decides what a pick does — it is a template, not a link to the record.

const byName = (a: LaborItem, b: LaborItem) => a.name.localeCompare(b.name);

/** "Confirmed labor rates only. Sorted by name from A to Z." */
export const pickableLaborRates = (rates: LaborItem[]) =>
  rates.filter((rate) => rate.isActive && rate.status === "active").sort(byName);

/** The confirmed rates that are switched off — searchable, never pickable. */
export const inactiveLaborRates = (rates: LaborItem[]) =>
  rates.filter((rate) => !rate.isActive && rate.status === "active").sort(byName);

export default function LaborRateSelectList({
  open,
  onClose,
  rates,
  onSelect,
  selectedId,
  onAddCustom,
  useTaxes = true,
  showPrices = true,
  breakpoint = "auto",
}: LaborRateSelectListProps) {
  const mobile = !useIsDesktop(breakpoint);

  const option = (rate: LaborItem) => ({
    id: rate.id,
    label: rate.name,
    caption: useTaxes ? taxabilityOf(rate) : undefined,
    avatar: <AvatarLaborRate size="xl" />,
    searchText: rate.name,
    rightTitle: showPrices ? formatAmount(rate.rate, rate) : undefined,
    rightCaption: showPrices ? `Cost: ${formatAmount(rate.cost, rate)}` : undefined,
  });

  // The custom form is a dialog of its own, so the list closes first.
  const footer =
    onAddCustom == null ? undefined : (
      <SelectListFooter variant="menuItem">
        <MenuItem
          label="Add custom labor rate"
          slotLeft={slot("plus")}
          onClick={() => {
            onClose();
            onAddCustom();
          }}
        />
      </SelectListFooter>
    );

  return (
    <ActiveInactiveList
      presentation={{ kind: "dialog", open, onClose }}
      mobile={mobile}
      title="Labor rates"
      searchPlaceholder="Labor rate..."
      noun="labor rates"
      noPermissionSuffix=". Ask an admin to add a labor rate."
      searchAbove={8}
      groups={[
        { key: "active", isActive: true, options: pickableLaborRates(rates).map(option) },
        {
          key: "inactive",
          isActive: false,
          label: <GroupLabel variant="primary" label="Inactive" />,
          options: inactiveLaborRates(rates).map(option),
        },
      ]}
      selectedId={selectedId}
      onPick={(id) => {
        const rate = rates.find((row) => row.id === id);
        if (rate != null) onSelect(rate);
      }}
      footer={footer}
    />
  );
}

export type { LaborRateSelectListProps } from "./LaborRateSelectList.types";
