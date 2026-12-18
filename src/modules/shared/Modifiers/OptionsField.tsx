import { MouseEvent, useRef } from "react";

import AvatarWarning from "../../../components/Avatar/AvatarWarning";
import Button from "../../../components/Button/Button";
import Card from "../../../components/Card/Card";
import IconButton from "../../../components/IconButton/IconButton";
import InputHelpText from "../../../components/InputHelpText/InputHelpText";
import ItemGroup from "../../../components/ItemGroup/ItemGroup";
import ItemTextBlock from "../../../components/ItemText/ItemText/ItemTextBlock";
import Label from "../../../components/Label/Label";
import ListItem from "../../../components/ListItem/ListItem";
import { PricebookModifierOption } from "../../../data/db/types";

import { markupText, STRATEGY_LABEL } from "./modifierRules";

import styles from "./Modifiers.module.scss";

// A Select's "Options" field (Figma 3367-36988, the cards 3367-39043): one card
// per option, in the order the line item lists them, and "Add option". With two
// or more the cards drag to reorder, from the grip or a long press anywhere.
//
// An option with NO LABEL — the price a Checkbox had before it became a Select
// — warns on its own card, and the form does not submit until it has one.

interface OptionsFieldProps {
  options: PricebookModifierOption[];
  onReorder: (from: number, to: number) => void;
  onAdd: () => void;
  onEdit: (option: PricebookModifierOption) => void;
  onMenu: (option: PricebookModifierOption, event: MouseEvent<HTMLButtonElement>) => void;
  isMenuOpenFor: (option: PricebookModifierOption) => boolean;
  /** The form's button was pressed — "Add at least one option" shows. */
  showErrors: boolean;
}

// ItemGroup starts a drag from the grip at once, or after a 250ms press anywhere.
const LONG_PRESS_MS = 250;

interface OptionCardProps extends Pick<OptionsFieldProps, "onEdit" | "onMenu"> {
  option: PricebookModifierOption;
  draggable: boolean;
  isMenuOpen: boolean;
  /** Injected by ItemGroup into the lifted copy of a dragged card. */
  isDragging?: boolean;
}

function OptionCard({ option, draggable, isMenuOpen, isDragging = false, onEdit, onMenu }: OptionCardProps) {
  // The release of a drag also fires a click, which must not open the form.
  const press = useRef<{ at: number; onGrip: boolean } | null>(null);
  const click = () => {
    const started = press.current;
    press.current = null;
    if (draggable && started != null && (started.onGrip || Date.now() - started.at >= LONG_PRESS_MS)) return;
    onEdit(option);
  };

  const unlabelled = option.label === "";
  const row = {
    variant: "titleCaption",
    avatar: unlabelled ? <AvatarWarning size="xl" /> : undefined,
    title: unlabelled ? "No Label" : option.label,
    titleClassName: unlabelled ? styles.noLabel : undefined,
    caption: STRATEGY_LABEL[option.priceStrategy],
    right: <ItemTextBlock align="right" variant="title" title={markupText(option)} />,
    slotRight: (
      <IconButton
        icon="ellipsis"
        variant="ghost"
        size="md"
        aria-label="Option actions"
        isPressed={isMenuOpen}
        noDebounce
        onClick={(event) => onMenu(option, event)}
      />
    ),
  } as const;
  return (
    <div className={styles.optionCard}>
      <Card
        padding="var(--size-1)"
        style={{ width: "100%" }}
        dragging={isDragging}
        onClick={click}
        onPointerDownCapture={(event) => {
          press.current = { at: Date.now(), onGrip: (event.target as Element).closest("[data-listitem-handle]") != null };
        }}
      >
        {draggable ? <ListItem {...row} isDraggable /> : <ListItem {...row} />}
      </Card>
    </div>
  );
}

export default function OptionsField({ options, onReorder, onAdd, onEdit, onMenu, isMenuOpenFor, showErrors }: OptionsFieldProps) {
  const canDrag = options.length > 1;
  return (
    <div className={styles.options} role="group" aria-label="Options">
      <Label as="span" variant="subtle">
        Options
      </Label>
      <div>
        {options.length > 0 && (
          <ItemGroup className={styles.optionList} onReorder={canDrag ? onReorder : undefined}>
            {options.map((option) => (
              <OptionCard
                key={option.id}
                option={option}
                draggable={canDrag}
                isMenuOpen={isMenuOpenFor(option)}
                onEdit={onEdit}
                onMenu={onMenu}
              />
            ))}
          </ItemGroup>
        )}
        <Button size="lg" variant="ghost" leftIcon="plus" isFullWidth onClick={onAdd}>
          Add option
        </Button>
      </div>
      {showErrors && options.length === 0 && (
        <InputHelpText status="error" slotLeft>
          Add at least one option
        </InputHelpText>
      )}
    </div>
  );
}
