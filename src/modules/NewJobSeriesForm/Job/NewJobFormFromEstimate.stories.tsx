import type { Meta, StoryObj } from "@storybook/react";

import { PhoneViewport } from "../../../stories/helpers";
import NewJobFormDemo from "./NewJobFormDemo";
import type { JobOrigin } from "./TypeModule.types";

// A job created out of an estimate (Figma page "Estimate", 24587-37913): the
// form opens with the estimate's values. EST-2248 is approved, not converted,
// and its down payment is paid.
const meta: Meta = {
  title: 'Modules/Job/"New Job" Form/Default/Parent Estimate',
  id: "modules-new-job-form-from-estimate",
  parameters: { controls: { disable: true } },
};

export default meta;

type Story = StoryObj;

const ORIGIN: JobOrigin = { kind: "estimate", estimateId: "EST-2248" };

export const Desktop: Story = {
  parameters: { layout: "centered" },
  render: () => <NewJobFormDemo breakpoint="desktop" origin={ORIGIN} />,
};

export const Mobile: Story = {
  parameters: { layout: "fullscreen" },
  render: () => (
    <PhoneViewport>
      <NewJobFormDemo breakpoint="mobile" origin={ORIGIN} />
    </PhoneViewport>
  ),
};
