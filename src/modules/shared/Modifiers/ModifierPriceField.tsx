import { ChangeEvent, useState } from "react";

import TextField from "../../../components/Fields/TextField/TextField";
import Input from "../../../components/Input/Input";
import RadioGroup from "../../../components/Radio/RadioGroup";
import RadioItem from "../../../components/Radio/RadioItem";
import { MarkupStrategy } from "../../../data/db/types";
import { NO_SUGGESTIONS } from "../../Product/NewProductForm/productRules";

import {
  EMPTY_MODIFIER_PRICE,
  isFixedMarkupText,
  isPercentMarkupText,
  MIN_PERCENT,
  modifierPriceCheck,
  ModifierPriceValues,
  padSigned,
  signedText,
  STRATEGY_LABEL,
} from "./modifierRules";

// The modifier's "Price strategy" field (Figma 3367-38200) — its OWN field, not
// the pricebook's shared one: no Manual option, no default, no calculated
// Price, and nothing is compared with the cost.
//
// The inputs have no label: the RadioItem title already names the value.
// "Must be −100% or more" is a verdict taken when the field loses the focus
// (or on the form's button), so typing never flips it.

export function useModifierPrice(initial: ModifierPriceValues = EMPTY_MODIFIER_PRICE) {
  const [values, setValues] = useState(initial);
  const [judgedTooLow, setJudgedTooLow] = useState(false);
  const check = modifierPriceCheck(values);
  return {
    values,
    setValues,
    check,
    showTooLow: judgedTooLow && values.strategy === "percentMarkup",
    judge: () => setJudgedTooLow(check.tooLow),
    reset: (next: ModifierPriceValues = EMPTY_MODIFIER_PRICE) => {
      setValues(next);
      setJudgedTooLow(false);
    },
  };
}

export type ModifierPriceState = ReturnType<typeof useModifierPrice>;

interface ModifierPriceFieldProps {
  state: ModifierPriceState;
  /** The form's button was pressed — the missing-value errors show. */
  showErrors: boolean;
}

export default function ModifierPriceField({ state, showErrors }: ModifierPriceFieldProps) {
  const { values, setValues, check, showTooLow, judge } = state;

  const input = (strategy: MarkupStrategy, accepts: (text: string) => boolean) => {
    const name = STRATEGY_LABEL[strategy];
    return (
      <Input>
        <TextField
          {...NO_SUGGESTIONS}
          aria-label={name}
          value={values[strategy]}
          onChange={(event: ChangeEvent<HTMLInputElement>) => {
            const field = event.target;
            const text = signedText(field.value);
            if (!accepts(text)) return;
            // Swapping a typed hyphen for "−" would send the caret to the end.
            const caret = field.selectionStart;
            if (text !== field.value) requestAnimationFrame(() => field.setSelectionRange(caret, caret));
            setValues({ ...values, [strategy]: text });
          }}
          onBlur={() => {
            setValues({ ...values, [strategy]: padSigned(values[strategy]) });
            judge();
          }}
          prefix={strategy === "fixedMarkup" ? "$" : undefined}
          suffix={strategy === "percentMarkup" ? "%" : undefined}
          placeholder="0.00"
          isValid={!((showErrors && check.missingMarkup) || showTooLow)}
          errorMessage={showTooLow ? `Must be −${Math.abs(MIN_PERCENT)}% or more` : `Enter ${name}`}
        />
      </Input>
    );
  };

  return (
    <Input label="Price strategy">
      <RadioGroup
        orientation="vertical"
        value={values.strategy ?? ""}
        onChange={(strategy) => setValues({ ...values, strategy: strategy as MarkupStrategy })}
        isValid={!(showErrors && check.missingStrategy)}
      >
        <RadioItem value="fixedMarkup" label={STRATEGY_LABEL.fixedMarkup} content={input("fixedMarkup", isFixedMarkupText)} />
        <RadioItem value="percentMarkup" label={STRATEGY_LABEL.percentMarkup} content={input("percentMarkup", isPercentMarkupText)} />
      </RadioGroup>
    </Input>
  );
}
