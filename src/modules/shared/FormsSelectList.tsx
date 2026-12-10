import { useEffect, useRef, useState } from "react";

import Button from "../../components/Button/Button";
import EmptyState from "../../components/EmptyState/EmptyState";
import SelectList from "../../components/SelectList/SelectList";
import SelectListFooter from "../../components/SelectList/SelectListFooter";
import SelectListItem from "../../components/SelectList/SelectListItem";
import SelectListItemGroup from "../../components/SelectList/SelectListItemGroup";
import { JOB_FORMS } from "../../data/db";
import { JobForm } from "../../data/db/types";

import { SelectPopover, SelectPopoverList } from "./selectPopover";

// The "Forms" picker — THE one build of the "Forms" SelectList (Figma file
// XBFKW2ThcuVxPbQQHw1XY2, page 13025-3934). Every place that adds forms to a
// job opens it (Daniel, 2026-12-05: "it's reused across the app"):
// - the New Job form's Forms field — inline card under the field on desktop,
//   drawer on mobile (`presentation.kind = "popover"`);
// - Job Details' Forms module (and the Complete / Hold job flows that reuse
//   it) — a group's "+" opens a dialog on desktop, drawer on mobile
//   (`presentation.kind = "dialog"`).
//
// The list, the same everywhere:
// - the company's forms A→Z; a row tap adds one more COPY (counter rows —
//   duplicates are allowed), the minus takes one back;
// - every opening starts from zero, even when the job already has forms;
// - search only with more than 8 forms; no match = "No forms match";
// - no forms at all = "No forms", with no search and no footer.
//
// How the picks are added depends on the presentation:
// - desktop inline card: no footer — closing the list adds them (the standard
//   multi-select rule);
// - mobile drawer: a full-width "Add N"; swiping the drawer down adds too;
// - desktop dialog: Cancel + "Add N"; Cancel, × and the scrim add nothing.
// "Add 0" is enabled: it closes the list and adds nothing (Daniel, 2026-12-05).

type Presentation = { kind: "popover"; pop: SelectPopover } | { kind: "dialog"; open: boolean; onClose: () => void };

interface FormsSelectListProps {
  presentation: Presentation;
  mobile: boolean;
  /** The added copies, A→Z — one entry per copy. Never called with an empty list. */
  onAdd: (forms: JobForm[]) => void;
  /** The forms offered. Default: the company's forms (`JOB_FORMS`). */
  forms?: JobForm[];
}

const SEARCH_THRESHOLD = 8;

export default function FormsSelectList({ presentation, mobile, onAdd, forms = JOB_FORMS }: FormsSelectListProps) {
  const open = presentation.kind === "popover" ? presentation.pop.open : presentation.open;
  const close = presentation.kind === "popover" ? presentation.pop.close : presentation.onClose;
  // Closing adds everywhere except the desktop dialog, whose Cancel / × /
  // scrim drop the picks.
  const addsOnClose = presentation.kind === "popover" || mobile;

  const options = [...forms].sort((a, b) => a.name.localeCompare(b.name));
  const [staged, setStaged] = useState<Record<string, number>>({});
  const total = Object.values(staged).reduce((sum, count) => sum + count, 0);

  const toAdd = (counts: Record<string, number>) =>
    options.flatMap((form) => Array<JobForm>(counts[form.id] ?? 0).fill(form));

  // Watch `open` itself: a popover closed by an outside click never calls an
  // onClose of ours. Start from zero on every opening; add on closing.
  const stagedRef = useRef(staged);
  stagedRef.current = staged;
  const wasOpen = useRef(open);
  useEffect(() => {
    if (open && !wasOpen.current) setStaged({});
    if (!open && wasOpen.current && addsOnClose) {
      const added = toAdd(stagedRef.current);
      if (added.length > 0) onAdd(added);
      setStaged({});
    }
    wasOpen.current = open;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const stage = (id: string) => setStaged((current) => ({ ...current, [id]: (current[id] ?? 0) + 1 }));
  const unstage = (id: string) =>
    setStaged((current) => ({ ...current, [id]: Math.max(0, (current[id] ?? 0) - 1) }));

  const add = () => {
    if (!addsOnClose) {
      const added = toAdd(staged);
      if (added.length > 0) onAdd(added);
      setStaged({});
    }
    close();
  };

  const addButton = (
    <Button size="lg" variant="solid" onClick={add}>
      {`Add ${total}`}
    </Button>
  );

  const hasForms = options.length > 0;
  // Footer: none on the desktop inline card and when there are no forms.
  const footer = !hasForms ? undefined : mobile ? (
    <SelectListFooter variant="actionBar" stretch>
      {addButton}
    </SelectListFooter>
  ) : presentation.kind === "dialog" ? (
    <SelectListFooter
      variant="actionBar"
      leadingButton={
        <Button size="lg" variant="ghost" onClick={close}>
          Cancel
        </Button>
      }
    >
      {addButton}
    </SelectListFooter>
  ) : undefined;

  const shared = {
    title: "Forms",
    // `multiSelect` only keeps the list OPEN across taps — the rows are counters.
    multiSelect: true,
    searchable: options.length > SEARCH_THRESHOLD,
    searchPlaceholder: "Form...",
    noResultsState: <EmptyState caption="No forms match" />,
    state: hasForms ? ("default" as const) : ("empty" as const),
    emptyState: { caption: "No forms" },
    footer,
  };

  const body = (
    <SelectListItemGroup>
      {options.map((form) => (
        <SelectListItem
          key={form.id}
          label={form.name}
          select="counter"
          count={staged[form.id] ?? 0}
          onDecrement={() => unstage(form.id)}
          onClick={() => stage(form.id)}
        />
      ))}
    </SelectListItemGroup>
  );

  return presentation.kind === "popover" ? (
    <SelectPopoverList pop={presentation.pop} mobile={mobile} {...shared}>
      {body}
    </SelectPopoverList>
  ) : (
    <SelectList
      variant={mobile ? "drawer" : "dialog"}
      breakpoint={mobile ? "mobile" : "desktop"}
      open={presentation.open}
      onClose={presentation.onClose}
      {...shared}
    >
      {body}
    </SelectList>
  );
}
