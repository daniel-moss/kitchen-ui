import type { Meta, StoryObj } from "@storybook/react";

import { PhoneViewport } from "../../../stories/helpers";
import NewJobFormDemo from "./NewJobFormDemo";
import type { JobOrigin } from "./TypeModule.types";

// TEMPORARY, like the "Job Walk/Default" stories — delete with job walk.
// A job created through "Create recall" on a job (Figma 24662-35250): Type is
// Recall, read-only, and the other options are disabled. The rest of the flow
// is the same as in "Default/Parent Job".
const meta: Meta = {
  title: 'Modules/Job/"New Job" Form/Job Walk/Parent Job',
  id: "modules-new-job-form-job-walk-from-job",
  parameters: { controls: { disable: true } },
};

export default meta;

type Story = StoryObj;

const ORIGIN: JobOrigin = { kind: "recall", jobId: "JOB-1214" };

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
