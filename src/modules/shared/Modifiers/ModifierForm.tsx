import { useEffect, useState } from "react";

import Button from "../../../components/Button/Button";
import Dialog from "../../../components/Dialog/Dialog";
import TextField from "../../../components/Fields/TextField/TextField";
import Input from "../../../components/Input/Input";
import PopoverFooter from "../../../components/Popover/PopoverFooter";
import Prompt from "../../../components/Prompt/Prompt";
import RadioGroup from "../../../components/Radio/RadioGroup";
import RadioItem from "../../../components/Radio/RadioItem";
import { toast } from "../../../components/Toast/Toaster";
import { PricebookModifier, PricebookModifierOption, PricebookModifierType } from "../../../data/db/types";
import useIsDesktop from "../../../hooks/useIsDesktop";
import { NO_SUGGESTIONS } from "../../Product/NewProductForm/productRules";

import ModifierPriceField, { useModifierPrice } from "./ModifierPriceField";
import { changeToCheckboxBody, modifierNameIssues, newModifierId, priceValuesOf, TYPE_LABEL } from "./modifierRules";
import OptionForm from "./OptionForm";
import OptionsField from "./OptionsField";
import useRowMenu from "./useRowMenu";

import styles from "./Modifiers.module.scss";

// The "New modifier" / "Edit modifier" form (Figma 3366-33495 and 3373-43309):
// Name and Type, then what the type needs — a Select its Options, a Checkbox
// its one Price strategy.
//
// CHANGING THE TYPE keeps what it can:
//   Checkbox → Select   the price becomes the first option, with no label yet.
//                       An unfinished price makes no option; it stays in the
//                       draft for a switch back.
//   Select → Checkbox   the first option's price is kept. With more than one
//                       option the "Change to Checkbox?" Prompt asks first.

interface ModifierFormProps {
  open: boolean;
  onClose: () => void;
  /** The modifier being edited. Undefined = "New modifier". */
  modifier?: PricebookModifier;
  /** The item's modifiers — the duplicate Name check. */
  modifiers: PricebookModifier[];
  /** Return `false` to say the save FAILED: the error toast shows and the form stays open. */
  onSave: (modifier: PricebookModifier) => void | boolean | Promise<void | boolean>;
  breakpoint?: "auto" | "desktop" | "mobile";
}

const checkboxPriceOf = (modifier?: PricebookModifier) => priceValuesOf(modifier?.type === "checkbox" ? modifier.options[0] : undefined);
const selectOptionsOf = (modifier?: PricebookModifier) => (modifier?.type === "select" ? modifier.options : []);

export default function ModifierForm({ open, onClose, modifier, modifiers, onSave, breakpoint = "auto" }: ModifierFormProps) {
  const mobile = !useIsDesktop(breakpoint);

  const [name, setName] = useState("");
  const [type, setType] = useState<PricebookModifierType | undefined>();
  const [options, setOptions] = useState<PricebookModifierOption[]>([]);
  const price = useModifierPrice();
  const [showErrors, setShowErrors] = useState(false);

  // The option form keeps its subject while it animates out; so does the Prompt.
  const [optionForm, setOptionForm] = useState<{ open: boolean; option?: PricebookModifierOption }>({ open: false });
  const [typePrompt, setTypePrompt] = useState({ open: false, body: "" });

  const menu = useRowMenu<PricebookModifierOption>({
    mobile,
    titleOf: (option) => option.label || "No Label",
    onEdit: (option) => setOptionForm({ open: true, option }),
    onDelete: (option) => setOptions((rows) => rows.filter((row) => row.id !== option.id)),
  });

  useEffect(() => {
    if (!open) {
      menu.close();
      setOptionForm((form) => ({ ...form, open: false }));
      setTypePrompt((prompt) => ({ ...prompt, open: false }));
      return;
    }
    setName(modifier?.name ?? "");
    setType(modifier?.type);
    setOptions(selectOptionsOf(modifier));
    price.reset(checkboxPriceOf(modifier));
    setShowErrors(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, modifier]);

  const issues = modifierNameIssues(
    name,
    type,
    // Closing: the modifier just added is in the list now, and must not count
    // as its own duplicate while the form fades out.
    open ? modifiers.filter((row) => row.id !== modifier?.id) : [],
  );
  const draft = { name, type, options, price: price.values };
  const saved = {
    name: modifier?.name ?? "",
    type: modifier?.type,
    options: selectOptionsOf(modifier),
    price: checkboxPriceOf(modifier),
  };
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);

  const toCheckbox = () => {
    if (options.length > 0) price.reset(priceValuesOf(options[0]));
    setOptions([]);
    setType("checkbox");
  };

  const changeType = (next: PricebookModifierType) => {
    if (next === type) return;
    // A new type asks for new values, so its errors wait for the button again.
    setShowErrors(false);
    if (next === "checkbox" && options.length > 1) {
      setTypePrompt({ open: true, body: changeToCheckboxBody(options) });
      return;
    }
    if (next === "checkbox") {
      toCheckbox();
      return;
    }
    const { strategy } = price.values;
    if (type === "checkbox" && strategy != null && !price.check.blocks)
      setOptions([{ id: newModifierId("option"), label: "", priceStrategy: strategy, markup: price.check.markup }]);
    setType("select");
  };

  const save = async () => {
    price.judge();
    const { strategy } = price.values;
    const blocked =
      issues.missing ||
      issues.tooLong != null ||
      issues.duplicate != null ||
      type == null ||
      (type === "select" ? options.length === 0 || options.some((option) => option.label === "") : price.check.blocks);
    if (blocked || type == null) {
      setShowErrors(true);
      return;
    }

    const next: PricebookModifier = {
      id: modifier?.id ?? newModifierId("modifier"),
      name: name.trim(),
      type,
      options:
        type === "select" || strategy == null
          ? options
          : [
              {
                id: modifier?.type === "checkbox" ? modifier.options[0].id : newModifierId("option"),
                label: "",
                priceStrategy: strategy,
                markup: price.check.markup,
              },
            ],
    };

    if ((await onSave(next)) === false) {
      toast({
        type: "error",
        variant: "detailed",
        title: modifier == null ? "Couldn't add the modifier" : "Couldn't update the modifier",
        caption: "Something went wrong. Please try again.",
      });
      return;
    }
    toast({ type: "success", title: modifier == null ? "Modifier added" : "Modifier updated" });
    onClose();
  };

  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
        title={modifier == null ? "New modifier" : "Edit modifier"}
        breakpoint={breakpoint}
        confirmOnDismiss={dirty}
        footer={
          <PopoverFooter
            slotLeft={
              <Button size="lg" variant="ghost" onClick={onClose}>
                Cancel
              </Button>
            }
          >
            <Button size="lg" variant="solid" onClick={save}>
              {modifier == null ? "Add modifier" : "Save"}
            </Button>
          </PopoverFooter>
        }
      >
        <div className={styles.fields}>
          <Input label="Name">
            <TextField
              {...NO_SUGGESTIONS}
              value={name}
              onChange={(event) => setName(event.target.value)}
              isValid={!((showErrors && issues.missing) || issues.tooLong != null || issues.duplicate != null)}
              errorMessage={issues.tooLong ?? issues.duplicate}
            />
          </Input>

          <Input label="Type">
            <RadioGroup
              orientation="horizontal"
              value={type ?? ""}
              onChange={(value) => changeType(value as PricebookModifierType)}
              isValid={!(showErrors && type == null)}
            >
              <RadioItem value="select" label={TYPE_LABEL.select} />
              <RadioItem value="checkbox" label={TYPE_LABEL.checkbox} />
            </RadioGroup>
          </Input>

          {type === "select" && (
            <OptionsField
              options={options}
              onReorder={(from, to) =>
                setOptions((rows) => {
                  const next = [...rows];
                  next.splice(to, 0, ...next.splice(from, 1));
                  return next;
                })
              }
              onAdd={() => setOptionForm({ open: true })}
              onEdit={(option) => setOptionForm({ open: true, option })}
              onMenu={menu.openFor}
              isMenuOpenFor={menu.isOpenFor}
              showErrors={showErrors}
            />
          )}
          {type === "checkbox" && <ModifierPriceField state={price} showErrors={showErrors} />}
        </div>
      </Dialog>

      {menu.menu}

      <OptionForm
        open={optionForm.open}
        onClose={() => setOptionForm((form) => ({ ...form, open: false }))}
        option={optionForm.option}
        onSave={(saved) =>
          setOptions((rows) => (rows.some((row) => row.id === saved.id) ? rows.map((row) => (row.id === saved.id ? saved : row)) : [...rows, saved]))
        }
        breakpoint={breakpoint}
      />

      <Prompt
        open={typePrompt.open}
        title="Change to Checkbox?"
        body={typePrompt.body}
        actionLabel="Change to Checkbox"
        actionVariant="danger"
        onAction={() => {
          setTypePrompt((prompt) => ({ ...prompt, open: false }));
          toCheckbox();
        }}
        onCancel={() => setTypePrompt((prompt) => ({ ...prompt, open: false }))}
        breakpoint={breakpoint}
      />
    </>
  );
}
