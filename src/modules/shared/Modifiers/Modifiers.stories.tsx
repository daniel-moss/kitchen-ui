import { ReactNode, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react";

import Button from "../../../components/Button/Button";
import Toaster from "../../../components/Toast/Toaster";
import { PRICEBOOK_MODIFIERS, PricebookModifier } from "../../../data/db";
import { cap, DeviceFrame, noop } from "../../../stories/helpers";

import ModifierForm from "./ModifierForm";
import ModifiersModule from "./ModifiersModule";
import useModifiers from "./useModifiers";

// The pricebook "Modifiers" (Figma file qhebbfbPHDVnv8IF1EC7Zg, page "↳ Shared
// Modules" → Modifiers 3366-29628): the module on the "Pricing" tab of a labor
// rate, a product and an other charge, and its "New" / "Edit" form. The whole
// tab is on those three panels' own pages.
const meta: Meta = {
  title: "Modules/Pricebook Items/Modifiers",
  parameters: { layout: "centered", controls: { disable: true } },
};

export default meta;

type Story = StoryObj;

const MODIFIERS = PRICEBOOK_MODIFIERS["after-hours-labor"];

const Example = ({ caption, children }: { caption: string; children: ReactNode }) => (
  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
    <span style={cap}>{caption}</span>
    {children}
  </div>
);

const Live = () => {
  const [rows, setRows] = useState<PricebookModifier[]>(MODIFIERS);
  const { module, overlays } = useModifiers({
    modifiers: rows,
    onSave: async (next) => setRows(next),
    canEdit: true,
    isLoading: false,
    mobile: false,
    breakpoint: "desktop",
  });
  return (
    <>
      {module}
      {overlays}
      <Toaster breakpoint="desktop" />
    </>
  );
};

/** The first one works: add, edit and delete. */
export const Module: Story = {
  name: '"Modifiers" Module',
  render: () => (
    <div style={{ display: "flex", flexDirection: "column", gap: 24, width: 368 }}>
      <Example caption="Default">
        <Live />
      </Example>
      <Example caption="No modifiers">
        <ModifiersModule modifiers={[]} onAdd={noop} onEdit={noop} onMenu={noop} />
      </Example>
      <Example caption="Read-only — an inactive item, or no permission to edit">
        <ModifiersModule modifiers={MODIFIERS} onAdd={noop} onEdit={noop} onMenu={noop} canEdit={false} />
      </Example>
      <Example caption="Loading">
        <ModifiersModule modifiers={[]} onAdd={noop} onEdit={noop} onMenu={noop} isLoading />
      </Example>
    </div>
  ),
};

const Form = ({ modifier, breakpoint }: { modifier?: PricebookModifier; breakpoint: "desktop" | "mobile" }) => {
  const [open, setOpen] = useState(true);
  return (
    <>
      <Button size="lg" variant="subtle" onClick={() => setOpen(true)}>
        {modifier == null ? "New modifier" : "Edit modifier"}
      </Button>
      <ModifierForm open={open} onClose={() => setOpen(false)} modifier={modifier} modifiers={MODIFIERS} onSave={noop} breakpoint={breakpoint} />
      <Toaster breakpoint={breakpoint} />
    </>
  );
};

/** "Technician level" is taken by a select, "Holiday" by a checkbox — type one to see the duplicate error. */
export const NewForm: Story = {
  name: '"New Modifier" Form',
  render: () => <Form breakpoint="desktop" />,
};

export const NewFormMobile: Story = {
  name: '"New Modifier" Form Mobile',
  render: () => (
    <DeviceFrame statusBar homeIndicator>
      <Form breakpoint="mobile" />
    </DeviceFrame>
  ),
};

/** A select with three options: the cards drag, and choosing Checkbox asks first. */
export const EditForm: Story = {
  name: '"Edit Modifier" Form',
  render: () => <Form modifier={MODIFIERS[0]} breakpoint="desktop" />,
};

export const EditFormMobile: Story = {
  name: '"Edit Modifier" Form Mobile',
  render: () => (
    <DeviceFrame statusBar homeIndicator>
      <Form modifier={MODIFIERS[0]} breakpoint="mobile" />
    </DeviceFrame>
  ),
};
