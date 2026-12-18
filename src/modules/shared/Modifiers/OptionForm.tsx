import { useEffect, useState } from "react";

import Button from "../../../components/Button/Button";
import Dialog from "../../../components/Dialog/Dialog";
import TextField from "../../../components/Fields/TextField/TextField";
import Input from "../../../components/Input/Input";
import PopoverFooter from "../../../components/Popover/PopoverFooter";
import { PricebookModifierOption } from "../../../data/db/types";
import { NO_SUGGESTIONS, overLimitError } from "../../Product/NewProductForm/productRules";

import ModifierPriceField, { useModifierPrice } from "./ModifierPriceField";
import { MAX_MODIFIER_TEXT, newModifierId, priceValuesOf } from "./modifierRules";

import styles from "./Modifiers.module.scss";

// The "New option" / "Edit option" form (Figma 3367-37347 and 3367-38749): a
// default Dialog over the modifier's own, with Label and Price strategy. It
// changes the modifier form's draft only, so it saves without a toast.

interface OptionFormProps {
  open: boolean;
  onClose: () => void;
  /** The option being edited. Undefined = "New option". */
  option?: PricebookModifierOption;
  onSave: (option: PricebookModifierOption) => void;
  breakpoint?: "auto" | "desktop" | "mobile";
}

export default function OptionForm({ open, onClose, option, onSave, breakpoint = "auto" }: OptionFormProps) {
  const [label, setLabel] = useState("");
  const [showErrors, setShowErrors] = useState(false);
  const price = useModifierPrice();

  useEffect(() => {
    if (!open) return;
    setLabel(option?.label ?? "");
    price.reset(priceValuesOf(option));
    setShowErrors(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, option]);

  const missingLabel = label.trim() === "";
  const tooLong = overLimitError(label, MAX_MODIFIER_TEXT);
  const dirty = label !== (option?.label ?? "") || JSON.stringify(price.values) !== JSON.stringify(priceValuesOf(option));

  const save = () => {
    price.judge();
    if (missingLabel || tooLong != null || price.check.blocks || price.values.strategy == null) {
      setShowErrors(true);
      return;
    }
    onSave({
      id: option?.id ?? newModifierId("option"),
      label: label.trim(),
      priceStrategy: price.values.strategy,
      markup: price.check.markup,
    });
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={option == null ? "New option" : "Edit option"}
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
            {option == null ? "Add option" : "Save"}
          </Button>
        </PopoverFooter>
      }
    >
      <div className={styles.fields}>
        <Input label="Label">
          <TextField
            {...NO_SUGGESTIONS}
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            isValid={!((showErrors && missingLabel) || tooLong != null)}
            errorMessage={tooLong}
          />
        </Input>
        <ModifierPriceField state={price} showErrors={showErrors} />
      </div>
    </Dialog>
  );
}
