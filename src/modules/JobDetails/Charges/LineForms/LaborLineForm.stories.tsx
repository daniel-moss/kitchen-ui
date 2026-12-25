import { ReactNode, useEffect, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";

import Button from "../../../../components/Button/Button";
import Toaster from "../../../../components/Toast/Toaster";
import { chargesOf, COMPANY, jobById, LABOR_ITEMS } from "../../../../data/db";
import type { LaborItem, LaborLine } from "../../../../data/db";
import { DeviceFrame } from "../../../../stories/helpers";

import LaborLineForm from "./LaborLineForm";
import { customLaborTemplate } from "./laborFields";

// The labor rate LINE-ITEM form (Figma "Pricebook · Next" qhebbfbPHDVnv8IF1EC7Zg,
// 3434-35357) — what a job's Charges open to add or edit a labor line. The
// stories use the demo database: job JOB-1201 (Wildwood Kitchen) and its
// pricebook labor rates. The live flow is in the demo app (Job Details →
// Summary → Charges → Labor rates).
const meta: Meta = {
  title: "Modules/Pricebook Items/Labor Rate/Line-Item",
  parameters: { controls: { disable: true } },
};

export default meta;

type Story = StoryObj;

const JOB = jobById("JOB-1201")!;
const rateById = (id: string): LaborItem => LABOR_ITEMS.find((rate) => rate.id === id)!;
/** JOB-1201's first labor line — the "Save" stories edit it. */
const FIRST_LINE = chargesOf(JOB).find((group) => group.key === "labor")!.items.find((charge) => charge.labor != null)!;

const Demo = ({
  breakpoint,
  rate,
  line,
  custom = false,
  customName,
  hasSubtypes = true,
}: {
  breakpoint: "desktop" | "mobile";
  rate: LaborItem;
  line?: LaborLine;
  custom?: boolean;
  customName?: string;
  hasSubtypes?: boolean;
}) => {
  // Opened right after mount: the form fills itself on the closed → open
  // change, the way the Charges segment opens it.
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(true), []);
  return (
    <>
      <Button size="lg" variant="subtle" onClick={() => setOpen(true)}>
        Open the form
      </Button>
      <LaborLineForm
        open={open}
        onClose={() => setOpen(false)}
        job={JOB}
        rate={rate}
        line={line}
        custom={custom}
        customName={customName}
        hasSubtypes={hasSubtypes}
        onSubmit={() => {}}
        onOpenRate={() => {}}
        breakpoint={breakpoint}
      />
      <Toaster breakpoint={breakpoint} />
    </>
  );
};

/**
 * The viewer can't see job financials (production's per-user
 * `cannot_view_job_financials`): the flag is switched off while the story is
 * open and put back when it closes.
 */
const NoFinancials = ({ children }: { children: ReactNode }) => {
  // Set before the first render — the form reads the flag while rendering.
  useState(() => {
    COMPANY.viewerFlags.canViewJobFinancials = false;
    return null;
  });
  useEffect(
    () => () => {
      COMPANY.viewerFlags.canViewJobFinancials = true;
    },
    [],
  );
  return <>{children}</>;
};

const mobile = (node: ReactNode) => (
  <DeviceFrame statusBar homeIndicator>
    {node}
  </DeviceFrame>
);

/** A new line from an hourly rate — "Add labor rate". */
export const Desktop: Story = {
  parameters: { layout: "centered" },
  render: () => <Demo breakpoint="desktop" rate={rateById("diagnostic-labor")} />,
};

export const Mobile: Story = {
  parameters: { layout: "centered" },
  render: () => mobile(<Demo breakpoint="mobile" rate={rateById("diagnostic-labor")} />),
};

/** An existing line — the form opens on its values and the button reads "Save". */
export const Edit: Story = {
  name: "Edit",
  parameters: { layout: "centered" },
  render: () => (
    <Demo breakpoint="desktop" rate={rateById(FIRST_LINE.laborRateId ?? "diagnostic-labor")} line={FIRST_LINE.labor} />
  ),
};

/** A rate with modifiers — the Modifiers module and the Price breakdown. */
export const WithModifiers: Story = {
  name: "With Modifiers",
  parameters: { layout: "centered" },
  render: () => <Demo breakpoint="desktop" rate={rateById("after-hours-labor")} />,
};

/** A flat-rate labor rate — Type opens on Flat. */
export const FlatRate: Story = {
  name: "Flat Rate",
  parameters: { layout: "centered" },
  render: () => <Demo breakpoint="desktop" rate={rateById("trip-charge")} />,
};

/** The company does not use subtypes — no Subtype field. */
export const NoSubtypes: Story = {
  name: "No Subtypes",
  parameters: { layout: "centered" },
  render: () => <Demo breakpoint="desktop" rate={rateById("diagnostic-labor")} hasSubtypes={false} />,
};

/** The viewer can't see job financials — no Pricing module. */
export const FinancialsOff: Story = {
  name: '"View Financials" Off',
  parameters: { layout: "centered" },
  render: () => (
    <NoFinancials>
      <Demo breakpoint="desktop" rate={rateById("diagnostic-labor")} />
    </NoFinancials>
  ),
};

/**
 * The CUSTOM line ("Add custom labor rate" in the Labor rates list): header
 * "Labor rate", Name first, Pricing = Cost + Price strategy only. Save makes
 * a Review labor rate unless the name matches one (the demo app shows that).
 */
export const Custom: Story = {
  name: "Custom",
  parameters: { layout: "centered" },
  render: () => <Demo breakpoint="desktop" rate={customLaborTemplate()} custom />,
};

export const CustomMobile: Story = {
  name: "Custom Mobile",
  parameters: { layout: "centered" },
  render: () => mobile(<Demo breakpoint="mobile" rate={customLaborTemplate()} custom />),
};

/** A custom line whose rate is still in Review — Edit opens the custom form with its saved name. */
export const CustomEdit: Story = {
  name: "Custom Edit",
  parameters: { layout: "centered" },
  render: () => (
    <Demo breakpoint="desktop" rate={rateById("rev-weekend-labor")} line={FIRST_LINE.labor} custom customName="Weekend labor" />
  ),
};

/** A custom line when the viewer can't see job financials — no Pricing module. */
export const CustomFinancialsOff: Story = {
  name: 'Custom "View Financials" Off',
  parameters: { layout: "centered" },
  render: () => (
    <NoFinancials>
      <Demo breakpoint="desktop" rate={customLaborTemplate()} custom />
    </NoFinancials>
  ),
};
