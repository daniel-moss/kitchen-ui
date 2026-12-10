import type { Meta, StoryObj } from "@storybook/react";

import { PhoneViewport } from "../../../stories/helpers";
import NewJobFormDemo from "./NewJobFormDemo";

// The "New Job" form, "Default" folder (Daniel, 2026-12-04; renamed from
// «"Create" Form/Job» the same day, before that "New Job ∕ Series",
// 2026-10-26). Split by parent on 2026-12-10, like "Job Walk": "Parent
// Estimate" and "Parent Job" live in the story files next to this one.
const meta: Meta = {
  title: 'Modules/Job/"New Job" Form/Default/No Parent',
  // Explicit ASCII id: the auto id inherits the title's "∕" (U+2215), and
  // messengers/keyboards silently turn it into "/" when the story URL is
  // shared — the link then 404s (Daniel hit this, 2026-09-08).
  //
  // LEFT ALONE by the 2026-09-29, 2026-12-04 and 2026-12-10 folder renames, on purpose: a
  // pinned id does not follow the title, so the link already shared keeps
  // working.
  id: "modules-new-job-series-form-job",
  parameters: { controls: { disable: true } },
};

export default meta;

type Story = StoryObj;

export const Desktop: Story = {
  parameters: { layout: "centered" },
  render: () => <NewJobFormDemo breakpoint="desktop" />,
};

// Works in the browser AND on a real phone (MOBILE.md): open this story's
// iframe URL on the device and Add to Home Screen — PhoneViewport owns the
// standalone viewport and the safe-area insets.
export const Mobile: Story = {
  parameters: { layout: "fullscreen" },
  render: () => (
    <PhoneViewport>
      <NewJobFormDemo breakpoint="mobile" />
    </PhoneViewport>
  ),
};
