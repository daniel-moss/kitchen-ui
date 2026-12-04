import type { Meta, StoryObj } from "@storybook/react";

import { JobWalkPage } from "./JobDetailsJobWalkStory";

// TEMPORARY (see JobDetailsJobWalkStory). A completed JOB WALK with no parent
// that already has a draft estimate (JOB-1219 → EST-2264): the Service form
// locks Type on Job walk with "The job has the estimate …" (Figma 30909-56299).
// The db has no job walk jobs, so the story opens it as one.

const meta: Meta = {
  title: "Modules/Job/Details/Job Walk/Child Estimate",
  id: "modules-job-details-job-walk-child-estimate",
  parameters: { layout: "fullscreen", controls: { disable: true } },
};

export default meta;
type Story = StoryObj;

const JOB_ID = "JOB-1219";

export const Desktop: Story = {
  render: () => <JobWalkPage jobId={JOB_ID} initialType="jobWalk" mobile={false} />,
};

export const Mobile: Story = {
  render: () => <JobWalkPage jobId={JOB_ID} initialType="jobWalk" mobile />,
};
