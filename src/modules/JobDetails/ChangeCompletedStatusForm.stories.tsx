import type { Meta, StoryObj } from "@storybook/react";

import { subStatusesFor } from "../../data/db";

import ChangeCompletedStatusForm from "./ChangeCompletedStatusForm";
import FormStoryFrame from "./FormStoryFrame";

// "Change completed status" (Figma 27214-62345, file N0cgcrhj7KhBovYXySJpqZ):
// the field states of its "Completed Status" (30836-55551) and "Status change
// reason" (30836-55595) sections.
const meta: Meta = {
  title: "Modules/Job/Details/Forms/Change Completed Status",
  parameters: { controls: { disable: true }, layout: "fullscreen" },
};

export default meta;
type Story = StoryObj;

const COMPLETED = subStatusesFor("completed");
const DEFAULT_SUB = COMPLETED.find((row) => row.isDefault)?.name ?? COMPLETED[0]?.name ?? "";
const REASON_REQUIRED = COMPLETED.find((row) => row.reasonRequired)?.name ?? "";

const Demo = ({
  mobile = false,
  current = DEFAULT_SUB,
  statuses = COMPLETED,
  press,
}: {
  mobile?: boolean;
  current?: string;
  statuses?: typeof COMPLETED;
  press?: string;
}) => (
  <FormStoryFrame mobile={mobile} icon="circle-check" press={press}>
    {(open, close) => (
      <ChangeCompletedStatusForm
        open={open}
        onClose={close}
        onSubmit={close}
        initialSubStatus={current}
        completedSubStatuses={statuses}
        mobile={mobile}
      />
    )}
  </FormStoryFrame>
);

/** The job's current sub-status is the default value. */
export const Desktop: Story = { render: () => <Demo /> };

/** The same, as a mobile drawer. */
export const Mobile: Story = { render: () => <Demo mobile /> };

/** A plain "Completed" job (no default sub-status was set): the field starts empty. */
export const NoCurrentStatus: Story = { name: "No current status", render: () => <Demo current="" /> };

/** The company has ONE completed sub-status: the system picks it, read-only. */
export const OnlyStatus: Story = { name: "Only status available", render: () => <Demo statuses={COMPLETED.slice(0, 1)} /> };

/** Saved with no status picked: "Choose Completed status". */
export const MissingStatus: Story = {
  name: "Missing Completed status",
  render: () => <Demo current="" press="Change completed status" />,
};

/** The picked status requires a reason: its own help text, then "Provide Status change reason". */
export const MissingReason: Story = {
  name: "Missing Status change reason",
  render: () => <Demo current={REASON_REQUIRED} press="Change completed status" />,
};
