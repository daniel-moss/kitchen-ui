import { MouseEvent } from "react";

import Avatar from "../../../components/Avatar/Avatar";
import DisplayModule from "../../../components/DisplayModule/DisplayModule";
import EmptyState from "../../../components/EmptyState/EmptyState";
import IconButton from "../../../components/IconButton/IconButton";
import ItemGroup from "../../../components/ItemGroup/ItemGroup";
import ListItem from "../../../components/ListItem/ListItem";
import HoverTooltip from "../../../components/Tooltip/HoverTooltip";
import { PricebookModifier } from "../../../data/db/types";

import { modifierCaption, TYPE_ICON } from "./modifierRules";

// The "Modifiers" module (Figma "↳ Shared Modules" → Modifiers 3366-29628) —
// the Pricing tab's second module, SHARED by labor rates, products and other
// charges. One row per modifier, in the order they were added: no sorting, no
// dragging, no truncation.
//
// Without the edit permission, or on an inactive item, the plus and the row
// menus are gone and the rows do not open.

interface ModifiersModuleProps {
  modifiers: PricebookModifier[];
  onAdd: () => void;
  onEdit: (modifier: PricebookModifier) => void;
  onMenu: (modifier: PricebookModifier, event: MouseEvent<HTMLButtonElement>) => void;
  isMenuOpenFor?: (modifier: PricebookModifier) => boolean;
  canEdit?: boolean;
  isLoading?: boolean;
}

/** The Loading frame draws three rows (3363-23918). */
const LOADING_ROWS = [0, 1, 2];

export default function ModifiersModule({
  modifiers,
  onAdd,
  onEdit,
  onMenu,
  isMenuOpenFor = () => false,
  canEdit = true,
  isLoading = false,
}: ModifiersModuleProps) {
  const row = (modifier: PricebookModifier) => {
    const content = {
      variant: "titleCaption",
      avatar: <Avatar size="xl" icon={TYPE_ICON[modifier.type]} />,
      title: modifier.name,
      caption: modifierCaption(modifier),
    } as const;
    if (!canEdit) return <ListItem key={modifier.id} {...content} />;
    return (
      <ListItem
        key={modifier.id}
        {...content}
        isClickable
        onClick={() => onEdit(modifier)}
        slotRight={
          <IconButton
            icon="ellipsis"
            variant="ghost"
            size="md"
            aria-label={`${modifier.name} actions`}
            isPressed={isMenuOpenFor(modifier)}
            noDebounce
            onClick={(event) => onMenu(modifier, event)}
          />
        }
      />
    );
  };

  return (
    <DisplayModule
      title="Modifiers"
      slotRight={
        isLoading || !canEdit ? undefined : (
          <HoverTooltip text="Add modifier">
            <IconButton icon="plus" variant="ghost" size="md" aria-label="Add modifier" onClick={onAdd} />
          </HoverTooltip>
        )
      }
      bodyPadded={false}
      content={
        isLoading ? (
          <ItemGroup>
            {LOADING_ROWS.map((index) => (
              <ListItem key={index} variant="titleCaption" avatar={<Avatar size="xl" isLoading />} title="" caption="" isLoading />
            ))}
          </ItemGroup>
        ) : modifiers.length === 0 ? (
          <EmptyState caption="No modifiers" />
        ) : (
          <ItemGroup>{modifiers.map(row)}</ItemGroup>
        )
      }
    />
  );
}
