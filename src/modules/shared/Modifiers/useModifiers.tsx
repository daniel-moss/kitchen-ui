import { ReactNode, useState } from "react";

import Prompt from "../../../components/Prompt/Prompt";
import { toast } from "../../../components/Toast/Toaster";
import { PricebookModifier } from "../../../data/db/types";

import ModifierForm from "./ModifierForm";
import ModifiersModule from "./ModifiersModule";
import useRowMenu from "./useRowMenu";

// Everything a pricebook panel needs for its modifiers, built once: the module,
// its row menu, the New / Edit form and the "Delete modifier?" Prompt.
//
// It comes in TWO parts because the panel has two places: `module` goes into
// the "Pricing" tab, `overlays` next to the SidePanel (whatever portals itself
// lives outside the panel).

interface UseModifiersOptions {
  modifiers: PricebookModifier[];
  /**
   * Any change — an add, an edit or a delete — with the item's WHOLE list after
   * it. Return `false` to say it FAILED: the error toast shows, and a form
   * stays open.
   */
  onSave: (modifiers: PricebookModifier[]) => Promise<void | boolean>;
  canEdit: boolean;
  isLoading: boolean;
  mobile: boolean;
  breakpoint?: "auto" | "desktop" | "mobile";
}

export default function useModifiers({ modifiers, onSave, canEdit, isLoading, mobile, breakpoint = "auto" }: UseModifiersOptions) {
  // Both keep their subject while they animate out.
  const [form, setForm] = useState<{ open: boolean; modifier?: PricebookModifier }>({ open: false });
  const [deleting, setDeleting] = useState<{ open: boolean; modifier?: PricebookModifier }>({ open: false });

  const edit = (modifier: PricebookModifier) => setForm({ open: true, modifier });
  const menu = useRowMenu<PricebookModifier>({
    mobile,
    titleOf: (modifier) => modifier.name,
    onEdit: edit,
    onDelete: (modifier) => setDeleting({ open: true, modifier }),
  });

  const save = (saved: PricebookModifier) =>
    onSave(
      modifiers.some((row) => row.id === saved.id) ? modifiers.map((row) => (row.id === saved.id ? saved : row)) : [...modifiers, saved],
    );

  const remove = async () => {
    setDeleting((prompt) => ({ ...prompt, open: false }));
    if ((await onSave(modifiers.filter((row) => row.id !== deleting.modifier?.id))) === false) {
      toast({ type: "error", variant: "detailed", title: "Couldn't delete the modifier", caption: "Something went wrong. Please try again." });
      return;
    }
    toast({ type: "success", title: "Modifier deleted" });
  };

  const module: ReactNode = (
    <ModifiersModule
      modifiers={modifiers}
      onAdd={() => setForm({ open: true })}
      onEdit={edit}
      onMenu={menu.openFor}
      isMenuOpenFor={menu.isOpenFor}
      canEdit={canEdit}
      isLoading={isLoading}
    />
  );

  const overlays: ReactNode = (
    <>
      {menu.menu}
      <ModifierForm
        open={form.open}
        onClose={() => setForm((current) => ({ ...current, open: false }))}
        modifier={form.modifier}
        modifiers={modifiers}
        onSave={save}
        breakpoint={breakpoint}
      />
      <Prompt
        open={deleting.open}
        title="Delete modifier?"
        body={`Are you sure you want to delete ${deleting.modifier?.name ?? ""}? Line items that already use it won't change.`}
        actionLabel="Delete"
        actionVariant="danger"
        actionIcon="trash-can"
        onAction={remove}
        onCancel={() => setDeleting((prompt) => ({ ...prompt, open: false }))}
        breakpoint={breakpoint}
      />
    </>
  );

  return {
    module,
    overlays,
    /** Closes whatever is open — the panel calls it when it closes. */
    close: () => {
      menu.close();
      setForm((current) => ({ ...current, open: false }));
      setDeleting((prompt) => ({ ...prompt, open: false }));
    },
  };
}
