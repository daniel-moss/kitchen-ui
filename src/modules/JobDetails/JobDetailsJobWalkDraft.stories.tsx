import type { Meta, StoryObj } from "@storybook/react";

import { JobWalkPage } from "./JobDetailsJobWalkStory";

// TEMPORARY (see JobDetailsJobWalkStory). A DRAFT with no Type yet (Daniel,
// 2026-12-05: one draft story, with no Type): the Service module shows the
// "No Type" empty state, and "Resume draft" opens the job walk "New job" form
// with the draft's values and Type empty. JOB-1220 is the minimal draft.

const meta: Meta = {
  title: "Modules/Job/Details/Job Walk/Draft",
  id: "modules-job-details-job-walk-draft",
  parameters: { layout: "fullscreen", controls: { disable: true } },
};

export default meta;
type Story = StoryObj;

const JOB_ID = "JOB-1220";

export const Desktop: Story = {
  render: () => <JobWalkPage jobId={JOB_ID} mobile={false} />,
};

export const Mobile: Story = {
  render: () => <JobWalkPage jobId={JOB_ID} mobile />,
};
