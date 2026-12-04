import type { Meta, StoryObj } from "@storybook/react";

import { JobWalkPage } from "./JobDetailsJobWalkStory";

// TEMPORARY (see JobDetailsJobWalkStory). A completed recall (JOB-1217 →
// JOB-1204): Type stays Recall, the other options are disabled and "Recall
// to" is the job's read-only card.

const meta: Meta = {
  title: "Modules/Job/Details/Job Walk/Parent Job",
  id: "modules-job-details-job-walk-from-job",
  parameters: { layout: "fullscreen", controls: { disable: true } },
};

export default meta;
type Story = StoryObj;

const JOB_ID = "JOB-1217";

export const Desktop: Story = {
  render: () => <JobWalkPage jobId={JOB_ID} mobile={false} />,
};

export const Mobile: Story = {
  render: () => <JobWalkPage jobId={JOB_ID} mobile />,
};
