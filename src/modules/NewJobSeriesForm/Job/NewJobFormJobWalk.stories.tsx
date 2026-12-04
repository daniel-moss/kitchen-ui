import type { Meta, StoryObj } from "@storybook/react";

import { PhoneViewport } from "../../../stories/helpers";
import NewJobFormDemo from "./NewJobFormDemo";

// TEMPORARY — the first release keeps production's job walk (Daniel,
// 2026-12-04): the Type module offers Service · Job walk · Recall. Story-only;
// the Demo app never turns it on. Delete this file (and the "Job Walk" entry
// in .storybook/preview.js) when job walk is removed — with the "Parent
// Estimate" and "Parent Job" story files next to it.
const meta: Meta = {
  title: 'Modules/Job/"New Job" Form/Job Walk/No Parent',
  // Kept from before the folder split, so links already shared still work.
  id: "modules-new-job-form-job-walk",
  parameters: { controls: { disable: true } },
};

export default meta;

type Story = StoryObj;

export const Desktop: Story = {
  parameters: { layout: "centered" },
  render: () => <NewJobFormDemo breakpoint="desktop" withJobWalk />,
};

export const Mobile: Story = {
  parameters: { layout: "fullscreen" },
  render: () => (
    <PhoneViewport>
      <NewJobFormDemo breakpoint="mobile" withJobWalk />
    </PhoneViewport>
  ),
};

