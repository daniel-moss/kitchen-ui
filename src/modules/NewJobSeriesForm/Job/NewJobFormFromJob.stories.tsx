import type { Meta, StoryObj } from "@storybook/react";

import { PhoneViewport } from "../../../stories/helpers";
import NewJobFormDemo from "./NewJobFormDemo";
import type { JobOrigin } from "./TypeModule.types";

// A job created through "Create recall" on a job (Figma page "Job (Recall)",
// 24213-35852): the form opens with the recalled job's values. JOB-1214 is
// finalized, has a source ID and contacts, and has no recall yet.
const meta: Meta = {
  title: 'Modules/Job/"New Job" Form/Default/Parent Job',
  id: "modules-new-job-form-from-job",
  parameters: { controls: { disable: true } },
};

export default meta;

type Story = StoryObj;

const ORIGIN: JobOrigin = { kind: "recall", jobId: "JOB-1214" };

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
