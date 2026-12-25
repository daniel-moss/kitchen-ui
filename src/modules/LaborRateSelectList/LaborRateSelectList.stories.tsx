import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";

import Button from "../../components/Button/Button";
import Toaster, { toast } from "../../components/Toast/Toaster";
import { LABOR_ITEMS, LaborItem } from "../../data/db";
import { DeviceFrame } from "../../stories/helpers";

import LaborRateSelectList from "./LaborRateSelectList";

// The "Labor rates" SelectList (Select Lists file XBFKW2ThcuVxPbQQHw1XY2,
// 13099-15566) — the list a labor rate is picked from. The rows are the demo
// database's confirmed labor rates (23 active, 4 inactive; the Review ones
// never show). Search a switched-off rate ("2025 rate", "Fuel") to see the
// "Inactive" group. "Add custom labor rate" opens the custom labor line form
// in Job Details; here it only says so in a toast.
const meta: Meta = {
  title: "Modules/Pricebook Items/Labor Rate/Select List",
  parameters: { controls: { disable: true } },
};

export default meta;

type Story = StoryObj;

const ACTIVE = LABOR_ITEMS.filter((rate) => rate.isActive);
const INACTIVE = LABOR_ITEMS.filter((rate) => !rate.isActive);

const Demo = ({
  breakpoint,
  rates = LABOR_ITEMS,
  canAdd = true,
}: {
  breakpoint: "desktop" | "mobile";
  rates?: LaborItem[];
  /** "Pricebook Create" ≥ Restricted — the footer shows. */
  canAdd?: boolean;
}) => {
  const [open, setOpen] = useState(true);
  const [picked, setPicked] = useState<LaborItem | null>(null);
  return (
    <>
      <Button size="lg" variant="subtle" onClick={() => setOpen(true)}>
        {picked == null ? "Pick a labor rate" : picked.name}
      </Button>
      <LaborRateSelectList
        open={open}
        onClose={() => setOpen(false)}
        rates={rates}
        selectedId={picked?.id}
        onSelect={setPicked}
        onAddCustom={canAdd ? () => toast({ type: "neutral", title: "Opens the custom labor line form" }) : undefined}
        breakpoint={breakpoint}
      />
      <Toaster breakpoint={breakpoint} />
    </>
  );
};

const mobile = (node: JSX.Element) => (
  <DeviceFrame statusBar homeIndicator>
    {node}
  </DeviceFrame>
);

export const Desktop: Story = {
  parameters: { layout: "centered" },
  render: () => <Demo breakpoint="desktop" />,
};

export const Mobile: Story = {
  parameters: { layout: "centered" },
  render: () => mobile(<Demo breakpoint="mobile" />),
};

/** 8 active rates or fewer — no search bar. */
export const FewLaborRates: Story = {
  name: "8 Labor Rates (No Search)",
  parameters: { layout: "centered" },
  render: () => <Demo breakpoint="desktop" rates={ACTIVE.slice(0, 8)} />,
};

/** No labor rates at all — "No labor rates" and the custom footer. */
export const NoLaborRates: Story = {
  name: "No Labor Rates",
  parameters: { layout: "centered" },
  render: () => <Demo breakpoint="desktop" rates={[]} />,
};

/** The same without "Pricebook Create" — no footer, the caption asks for an admin. */
export const NoLaborRatesNoPermission: Story = {
  name: "No Labor Rates AND Permissions",
  parameters: { layout: "centered" },
  render: () => <Demo breakpoint="desktop" rates={[]} canAdd={false} />,
};

/** Only switched-off rates — they show disabled under "No active labor rates". */
export const NoActiveLaborRates: Story = {
  name: "No Active Labor Rates",
  parameters: { layout: "centered" },
  render: () => <Demo breakpoint="desktop" rates={INACTIVE} />,
};

/** The same without "Pricebook Create". */
export const NoActiveLaborRatesNoPermission: Story = {
  name: "No Active Labor Rates AND Permissions",
  parameters: { layout: "centered" },
  render: () => <Demo breakpoint="desktop" rates={INACTIVE} canAdd={false} />,
};

/** No "Pricebook Create" — the list without its footer. */
export const NoPermission: Story = {
  name: "No Permission",
  parameters: { layout: "centered" },
  render: () => <Demo breakpoint="desktop" canAdd={false} />,
};

export const NoLaborRatesMobile: Story = {
  name: "No Labor Rates / Mobile",
  parameters: { layout: "centered" },
  render: () => mobile(<Demo breakpoint="mobile" rates={[]} />),
};
