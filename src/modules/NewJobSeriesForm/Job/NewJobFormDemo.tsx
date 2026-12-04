import { useState } from "react";

import Button from "../../../components/Button/Button";
import Toaster from "../../../components/Toast/Toaster";
import NewJobForm from "./NewJobForm";
import type { JobOrigin } from "./TypeModule.types";

// The story harness shared by the "New Job" Form stories and their temporary
// "Job Walk" folder: a button that reopens the form + the toaster.
export default function NewJobFormDemo({
  breakpoint,
  withJobWalk = false,
  origin,
}: {
  breakpoint: "desktop" | "mobile";
  withJobWalk?: boolean;
  origin?: JobOrigin;
}) {
  const [open, setOpen] = useState(true);
  return (
    <>
      <Button size="lg" variant="subtle" leftIcon="plus" onClick={() => setOpen(true)}>
        New job
      </Button>
      <NewJobForm
        open={open}
        onClose={() => setOpen(false)}
        onEditDraft={() => setOpen(true)}
        breakpoint={breakpoint}
        withJobWalk={withJobWalk}
        origin={origin}
      />
      <Toaster breakpoint={breakpoint} />
    </>
  );
}
