import type { Meta, StoryObj } from "@storybook/react";

import { PhoneViewport } from "../../../stories/helpers";
import NewJobFormDemo from "./NewJobFormDemo";
import type { JobOrigin } from "./TypeModule.types";

// TEMPORARY, like the "Job Walk/Default" stories — delete with job walk.
// A job created out of an estimate (Figma 24579-37048): Type is Service and
// the other options are disabled. Only Type is prefilled here; the rest of the form starts empty.
const meta: Meta = {
  title: 'Modules/Job/"New Job" Form/Job Walk/Parent Estimate',
  id: "modules-new-job-form-job-walk-from-estimate",
  parameters: { controls: { disable: true } },
};

export default meta;

type Story = StoryObj;

const ORIGIN: JobOrigin = { kind: "estimate", estimateId: "EST-2201" };

export const Desktop: Story = {
  parameters: { layout: "centered" },
  render: () => <NewJobFormDemo breakpoint="desktop" withJobWalk origin={ORIGIN} />,
};

export const Mobile: Story = {
  parameters: { layout: "fullscreen" },
  render: () => (
    <PhoneViewport>
      <NewJobFormDemo breakpoint="mobile" withJobWalk origin={ORIGIN} />
    </PhoneViewport>
  ),
};
