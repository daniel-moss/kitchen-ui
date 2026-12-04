import type { Meta, StoryObj } from "@storybook/react";

import { JobWalkPage } from "./JobDetailsJobWalkStory";

// TEMPORARY (see JobDetailsJobWalkStory). A completed JOB WALK with no parent
// and no invoice or estimate yet (Daniel, 2026-12-04). JOB-1064 has a product
// tracked in inventory, so the Service form shows the stock warning under
// Type. The db has no job walk jobs, so the story opens it as one.

const meta: Meta = {
  title: "Modules/Job/Details/Job Walk/No Parent",
  // The id the old single "Job Walk" stories had — keeps links working.
  id: "modules-job-details-job-walk",
  parameters: { layout: "fullscreen", controls: { disable: true } },
};

export default meta;
type Story = StoryObj;

const JOB_ID = "JOB-1064";

export const Desktop: Story = {
  render: () => <JobWalkPage jobId={JOB_ID} initialType="jobWalk" mobile={false} />,
};

export const Mobile: Story = {
  render: () => <JobWalkPage jobId={JOB_ID} initialType="jobWalk" mobile />,
};
