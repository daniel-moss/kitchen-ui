import { useEffect, useState } from "react";

import Button from "../../../../components/Button/Button";
import Dialog from "../../../../components/Dialog/Dialog";
import PopoverFooter from "../../../../components/Popover/PopoverFooter";
import { toast } from "../../../../components/Toast/Toaster";
import { ChargeItem, DISCOUNT_SUBTYPES } from "../../../../data/db";
import useIsDesktop from "../../../../hooks/useIsDesktop";
import { isBlank, numberOf } from "../../../Product/NewProductForm/productRules";
import { NameField, nameIssues, SubtypeField, subtypeRules } from "../../../shared/pricebookFields";
import DiscountField, { discountText } from "../../NewDiscountForm/DiscountField";
import { DiscountGeneral } from "../DiscountPanel.types";

import styles from "../DiscountPanel.module.scss";
import { PricebookName } from "../../../shared/pricebookNames";

// The discount's "General" edit form (the SHARED General module's edit
// form, Figma 3373-41359 and 3373-41364): a default Dialog titled "General"
// with Name, Subtype and Discount, pre-filled. The discount is edited as a
// positive amount and stored negative.
//
// They are the same fields the "Create" form uses. This is an "Edit" form, so it "shows every field that applies,
// required or optional" (Shared Behavior → Which Fields Show): Subtype appears
// whenever the company has subtypes, with "(optional)" and a "No subtype" row
// when the company does not require one.

interface EditGeneralDialogProps {
  open: boolean;
  onClose: () => void;
  discount: ChargeItem;
  /** Every other pricebook item's name — production's `description` is unique. */
  existingNames?: PricebookName[];
  /** The company requires a subtype. */
  requireSubtypes?: boolean;
  /** Return `false` to say the save FAILED: the error toast shows and the form stays open. */
  onSave: (edits: DiscountGeneral) => void | boolean | Promise<void | boolean>;
  breakpoint?: "auto" | "desktop" | "mobile";
}

export default function EditGeneralDialog({
  open,
  onClose,
  discount,
  existingNames = [],
  requireSubtypes = false,
  onSave,
  breakpoint = "auto",
}: EditGeneralDialogProps) {
  const mobile = !useIsDesktop(breakpoint);
  const subtype = subtypeRules(DISCOUNT_SUBTYPES, requireSubtypes);

  const [name, setName] = useState(discount.name);
  const [subtypeId, setSubtypeId] = useState<string | null>(discount.subtypeId);
  const [amount, setAmount] = useState(discountText(discount.price));
  const [showErrors, setShowErrors] = useState(false);

  // Re-read the record every time the form opens — the panel may have changed
  // underneath it. A lone required subtype is the value.
  useEffect(() => {
    if (!open) return;
    setName(discount.name);
    setSubtypeId(subtype.lone?.id ?? discount.subtypeId);
    setAmount(discountText(discount.price));
    setShowErrors(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, discount]);

  const issues = nameIssues(name, existingNames, discount.name);
  const missingSubtype = subtype.required && subtypeId == null;
  const missingAmount = isBlank(amount);
  // Typed positive, stored negative ($0.00 stays 0).
  const price = -numberOf(amount) || 0;
  const dirty = name !== discount.name || subtypeId !== discount.subtypeId || missingAmount || price !== discount.price;

  const save = async () => {
    if (issues.missing || issues.tooLong != null || issues.duplicate || missingSubtype || missingAmount) {
      setShowErrors(true);
      return;
    }

    if ((await onSave({ name: name.trim(), subtypeId, price })) === false) {
      toast({
        type: "error",
        variant: "detailed",
        title: 'Couldn\'t update "General" module',
        caption: "Something went wrong. Please try again.",
      });
      return;
    }

    toast({ type: "success", title: '"General" module updated' });
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="General"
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
            Save
          </Button>
        </PopoverFooter>
      }
    >
      <div className={styles.fields}>
        <NameField
          value={name}
          onChange={setName}
          existingNames={existingNames}
          ownName={discount.name}
          showErrors={showErrors}
        />
        <SubtypeField
          subtypes={DISCOUNT_SUBTYPES}
          required={requireSubtypes}
          value={subtypeId}
          onChange={setSubtypeId}
          showErrors={showErrors}
          mobile={mobile}
        />
        <DiscountField value={amount} onChange={setAmount} showErrors={showErrors} />
      </div>
    </Dialog>
  );
}
