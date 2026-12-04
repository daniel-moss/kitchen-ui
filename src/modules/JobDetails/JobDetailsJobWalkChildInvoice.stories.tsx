import type { Meta, StoryObj } from "@storybook/react";

import { JobWalkPage } from "./JobDetailsJobWalkStory";

// TEMPORARY (see JobDetailsJobWalkStory). A completed SERVICE job with no
// parent that already has a draft invoice (JOB-1218 → INV-3164): the Service
// form locks Type on Service with "The job has the invoice …" (Figma
// 30909-56439), and the inventory warning stays hidden.

const meta: Meta = {
  title: "Modules/Job/Details/Job Walk/Child Invoice",
  id: "modules-job-details-job-walk-child-invoice",
  parameters: { layout: "fullscreen", controls: { disable: true } },
};

export default meta;
type Story = StoryObj;

const JOB_ID = "JOB-1218";

export const Desktop: Story = {
  render: () => <JobWalkPage jobId={JOB_ID} mobile={false} />,
};

export const Mobile: Story = {
  render: () => <JobWalkPage jobId={JOB_ID} mobile />,
};
