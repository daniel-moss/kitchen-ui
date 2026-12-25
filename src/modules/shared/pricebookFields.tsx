import { MouseEvent, ReactNode } from "react";

import EmptyState from "../../components/EmptyState/EmptyState";
import SelectField from "../../components/Fields/SelectField/SelectField";
import TextField from "../../components/Fields/TextField/TextField";
import { InputHelpTextStatus } from "../../components/InputHelpText/InputHelpText.types";
import Input from "../../components/Input/Input";
import SelectListItem from "../../components/SelectList/SelectListItem";
import SelectListItemGroup from "../../components/SelectList/SelectListItemGroup";
import { canClassifySubtypes } from "../../data/db";
import { PricebookSubtype } from "../../data/db/types";
import {
  decimalText,
  isBlank,
  isMoneyText,
  MAX_NAME,
  NO_SUGGESTIONS,
  overLimitError,
  padMoneyOnBlur,
} from "../Product/NewProductForm/productRules";

import { PricebookName } from "./pricebookNames";
import { SelectPopoverList, useSelectPopover } from "./selectPopover";

// The pricebook "Shared Fields" (Figma file qhebbfbPHDVnv8IF1EC7Zg, page
// "Shared Fields" 3060-14391) — the inputs every pricebook item's "Create" form
// and side-panel edit dialogs share, built once so the two can not drift.
//
// Each field documents its own rules in the same four headings: Applies when ·
// Must be filled in when · Default · Input rules. WHICH form shows a field
// comes from the one form rule (Shared Behavior → Which Fields Show, 3060-14505):
//   "Create" form  only fields the user must fill in; a required field with
//                  only one option is shown read-only, with it selected
//   "Edit" form    every field that applies, required or optional
// so the CALLER decides whether to render a field, and the field decides how.

// ---- Name (3054-8589) -------------------------------------------------------

/**
 * Name's three problems. "Enter Name" waits for Create/Save; the 50-character
 * limit and the duplicate check speak while typing ("Compares names ignoring
 * upper/lower case and trims spaces"). `ownName` is the record's current name
 * in an edit form — saving it unchanged is never a duplicate. `duplicate` is
 * the existing item, so the error can name ITS type, not the new item's.
 */
export const nameIssues = (name: string, existingNames: PricebookName[], ownName?: string) => {
  const key = (value: string) => value.trim().toLowerCase();
  const missing = name.trim() === "";
  return {
    missing,
    tooLong: overLimitError(name, MAX_NAME),
    duplicate:
      missing || (ownName != null && key(name) === key(ownName))
        ? undefined
        : existingNames.find((taken) => key(taken.name) === key(name)),
  };
};

interface NameFieldProps {
  value: string;
  onChange: (value: string) => void;
  /** Every name in the pricebook, of any type, inactive included (`pricebookNames`). */
  existingNames?: PricebookName[];
  /** The record's own name, in an edit form. */
  ownName?: string;
  /** Create/Save was pressed — "Enter Name" shows. */
  showErrors: boolean;
}

export function NameField({ value, onChange, existingNames = [], ownName, showErrors }: NameFieldProps) {
  const issues = nameIssues(value, existingNames, ownName);
  return (
    // 50 characters max, text keyboard, autocorrect and auto-capitalisation
    // off. The limit never stops the typing: over it the field turns red with
    // "60 / 50 characters".
    <Input label="Name">
      <TextField
        {...NO_SUGGESTIONS}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        isValid={!((showErrors && issues.missing) || issues.tooLong != null || issues.duplicate != null)}
        errorMessage={issues.tooLong ?? (issues.duplicate != null ? `${issues.duplicate.itemLabel} with this name already exists` : undefined)}
      />
    </Input>
  );
}

// ---- Subtype (3060-14052) ---------------------------------------------------

/**
 * Subtype's rules (Figma 3060-14052, updated 2026-11-16).
 *   Applies when           the company supports subtypes (the list is not
 *                          empty), for any item type except Tax — the tax rate
 *                          forms, table and filters never render this field
 *   Must be filled in when the company requires subtypes and there are 2 or
 *                          more. With one subtype, the system picks it
 *   Default                none — except the single subtype the system picks,
 *                          shown read-only with "The only subtype available"
 *                          (the caller pre-picks it into its value)
 *   Optional               clearable with the field's own ×
 * Opens the "Subtypes" select list (Select Lists file, page 12968-1387):
 * single-select, A to Z, search "Subtype...", no match "No subtypes match".
 */
export const subtypeRules = (subtypes: PricebookSubtype[], required: boolean) => {
  const applies = subtypes.length > 0;
  const lone = applies && required && subtypes.length === 1 ? subtypes[0] : undefined;
  return { applies, required: applies && required, lone };
};

interface SubtypeFieldProps {
  subtypes: PricebookSubtype[];
  /** The company requires a subtype (`require_subtypes`). */
  required: boolean;
  value: string | null;
  onChange: (subtypeId: string | null) => void;
  /** Create/Save was pressed — "Choose Subtype" shows. */
  showErrors: boolean;
  mobile: boolean;
  /**
   * A help text on the EDITABLE field — the line form's "Doesn't match the
   * pricebook". "You can't classify subtypes" and the single-subtype text win.
   */
  helpText?: ReactNode;
  helpTextStatus?: InputHelpTextStatus;
}

export function SubtypeField({ subtypes, required, value, onChange, showErrors, mobile, helpText, helpTextStatus }: SubtypeFieldProps) {
  const pop = useSelectPopover(mobile);
  const rules = subtypeRules(subtypes, required);
  if (!rules.applies) return null;

  if (rules.lone)
    return (
      <Input label="Subtype" helpText="The only subtype available">
        <SelectField value={rules.lone.name} readOnly />
      </Input>
    );

  // Without "Classify subtypes" (production `cannot_classify_subtypes`) the
  // field still shows its value but is READ-ONLY (Figma 3342-20391; production
  // disables it). It can be empty: an optional subtype, or a required one the
  // item never got.
  if (!canClassifySubtypes()) {
    const shown = subtypes.find((row) => row.id === value);
    return (
      <Input label="Subtype" labelCondition={rules.required ? undefined : "optional"} helpText="You can't classify subtypes">
        {/* A required subtype that is still empty keeps its error: the form
            cannot be saved, as production's server refuses it. */}
        <SelectField value={shown?.name} readOnly isValid={!(showErrors && rules.required && shown == null)} />
      </Input>
    );
  }

  const chosen = subtypes.find((row) => row.id === value);
  return (
    <>
      <Input label="Subtype" labelCondition={rules.required ? undefined : "optional"} helpText={helpText} helpTextStatus={helpTextStatus}>
        <SelectField
          value={chosen?.name}
          open={pop.open}
          onClick={(event: MouseEvent<HTMLDivElement>) => pop.toggle(event.currentTarget)}
          isValid={!(showErrors && rules.required && value == null)}
          // An OPTIONAL subtype clears with the field's own × — the DS rule for
          // an optional SelectField, in place of a "No subtype" row (Daniel,
          // 2026-11-03).
          isClearable={!rules.required}
          onClear={() => onChange(null)}
        />
      </Input>

      {/* Single-select, "sorted by name from A to Z". */}
      <SelectPopoverList
        pop={pop}
        mobile={mobile}
        title="Subtype"
        searchable
        searchPlaceholder="Subtype..."
        noResultsState={<EmptyState caption="No subtypes match" />}
      >
        <SelectListItemGroup>
          {[...subtypes]
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((subtype) => (
              <SelectListItem
                key={subtype.id}
                label={subtype.name}
                selected={subtype.id === value}
                onClick={() => {
                  onChange(subtype.id);
                  pop.close();
                }}
              />
            ))}
        </SelectListItemGroup>
      </SelectPopoverList>
    </>
  );
}

// ---- Cost (3054-8673) -------------------------------------------------------

interface CostFieldProps {
  /** The typed text, as the field keeps it ("12.5", "100.00"). */
  value: string;
  onChange: (next: string) => void;
  /**
   * Runs after the field pads its value on blur — the owner judges its
   * Price strategy verdict here ("Cost's blur takes its price verdict too").
   */
  onBlur?: () => void;
  /** Create/Save was pressed — an empty Cost shows "Enter Cost". */
  showErrors: boolean;
  /** An HOURLY labor rate: "per hour" after the value. Default false. */
  perHour?: boolean;
}

/**
 * Cost. Must be filled in: always ("Missing Value" — checked by Create or
 * Save, not while typing). Default: none. Input rules: only digits and a dot,
 * a typed comma becomes a dot; up to 3 decimals and 7 digits before the dot;
 * no minus; "$100" → "$100.00" when the field loses the focus; the decimal
 * keyboard on a phone; "per hour" only for an Hourly labor rate.
 *
 * Moved from the Labor Rate page to Shared Fields on 2026-11-16, when the
 * product "Create" form took it too.
 */
export function CostField({ value, onChange, onBlur, showErrors, perHour = false }: CostFieldProps) {
  return (
    <Input label="Cost">
      <TextField
        value={value}
        onChange={(event) => isMoneyText(decimalText(event.target.value)) && onChange(decimalText(event.target.value))}
        onBlur={() => {
          onChange(padMoneyOnBlur(value));
          onBlur?.();
        }}
        keyboard="decimal"
        prefix="$"
        suffix={perHour ? "per hour" : undefined}
        placeholder="0.00"
        isValid={!(showErrors && isBlank(value))}
      />
    </Input>
  );
}
