import type { Meta, StoryObj } from "@storybook/react";

import { JobWalkPage } from "./JobDetailsJobWalkStory";

// TEMPORARY (see JobDetailsJobWalkStory). A completed job created out of an
// estimate (JOB-1216 ← EST-2263): Type stays Service, the other options are
// disabled and the help text names the estimate.

const meta: Meta = {
  title: "Modules/Job/Details/Job Walk/Parent Estimate",
  id: "modules-job-details-job-walk-from-estimate",
  parameters: { layout: "fullscreen", controls: { disable: true } },
};

export default meta;
type Story = StoryObj;

const JOB_ID = "JOB-1216";

export const Desktop: Story = {
  render: () => <JobWalkPage jobId={JOB_ID} mobile={false} />,
};

export const Mobile: Story = {
  render: () => <JobWalkPage jobId={JOB_ID} mobile />,
};
