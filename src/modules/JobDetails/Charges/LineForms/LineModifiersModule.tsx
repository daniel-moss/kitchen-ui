import { MouseEvent } from "react";

import DisplayModule from "../../../../components/DisplayModule/DisplayModule";
import ItemGroup from "../../../../components/ItemGroup/ItemGroup";
import ItemTextBlock from "../../../../components/ItemText/ItemText/ItemTextBlock";
import ItemValue from "../../../../components/ItemText/ItemValue/ItemValue";
import ListItem from "../../../../components/ListItem/ListItem";
import SelectListItem from "../../../../components/SelectList/SelectListItem";
import SelectListItemGroup from "../../../../components/SelectList/SelectListItemGroup";
import { LineModifierPick, pickOf } from "../../../../data/db";
import type { PricebookModifier } from "../../../../data/db";
import { markupText } from "../../../shared/Modifiers/modifierRules";
import { SelectPopoverList, useSelectPopover } from "../../../shared/selectPopover";

// The line form's "Modifiers" module (Figma "Shared Modules" → Modifiers
// 3472-45172, 2026-12-23). It replaces production's "Sale options".
//
//   Shown only when the pricebook item has modifiers, in the item's order.
//   ItemGroup "separated". A SELECT is a compact clickable row whose value
//   opens a single-select list ("None" on top, then the options; a search
//   only past 8 options); a CHECKBOX is a compact toggle row with its price
//   change on the right. Defaults: None / off.
//   "View financials" OFF hides every price — the rows and the choices stay.
//   Picks never change the "Price strategy" field, only the Price breakdown.
//
//   Removed modifiers: the form drops the picks the item no longer has when it
//   opens and this module shows ONE warning banner naming them. Closing the
//   form without saving keeps the line as it was.

/** "Option (Modifier), Modifier" — a select names its option, a checkbox its modifier. */
export const removedPicksText = (removed: LineModifierPick[], noun: string) =>
  `No longer on the ${noun}: ${removed
    .map((pick) => (pick.type === "select" ? `${pick.optionLabel} (${pick.modifierName})` : pick.modifierName))
    .join(", ")}. Removed from this line when you save.`;

interface LineModifiersModuleProps {
  modifiers: PricebookModifier[];
  picks: LineModifierPick[];
  onChange: (picks: LineModifierPick[]) => void;
  /** The picks dropped when the form opened — the banner. */
  removed: LineModifierPick[];
  /** The item type for the banner: "labor rate". */
  noun: string;
  /** False: "View financials" is OFF — no prices. */
  showPrices: boolean;
  mobile: boolean;
}

export default function LineModifiersModule({ modifiers, picks, onChange, removed, noun, showPrices, mobile }: LineModifiersModuleProps) {
  if (modifiers.length === 0) return null;

  const pickFor = (modifier: PricebookModifier) => picks.find((pick) => pick.modifierId === modifier.id);
  const setPick = (modifier: PricebookModifier, optionId: string | null) =>
    onChange([...picks.filter((pick) => pick.modifierId !== modifier.id), ...(optionId != null ? [pickOf(modifier, optionId)] : [])]);

  return (
    <DisplayModule
      variant="bodyOnly"
      bodyPadded={false}
      status={removed.length > 0 ? "warning" : "none"}
      banner={removed.length > 0 ? { children: removedPicksText(removed, noun) } : undefined}
      content={
        <ItemGroup separated>
          {modifiers.map((modifier) =>
            modifier.type === "select" ? (
              <SelectRow
                key={modifier.id}
                modifier={modifier}
                pick={pickFor(modifier)}
                onPick={(optionId) => setPick(modifier, optionId)}
                showPrices={showPrices}
                mobile={mobile}
              />
            ) : (
              <ListItem
                key={modifier.id}
                isClickable
                toggle
                size="compact"
                checked={pickFor(modifier) != null}
                onCheckedChange={(on) => setPick(modifier, on ? modifier.options[0].id : null)}
                variant="title"
                title={modifier.name}
                right={
                  showPrices ? <ItemTextBlock align="right" variant="tag" tag={markupText(modifier.options[0])} tagColor="strong" /> : undefined
                }
              />
            ),
          )}
        </ItemGroup>
      }
    />
  );
}

/** One Select modifier: the row is the trigger, the list opens under it, right edges aligned. */
function SelectRow({
  modifier,
  pick,
  onPick,
  showPrices,
  mobile,
}: {
  modifier: PricebookModifier;
  pick: LineModifierPick | undefined;
  onPick: (optionId: string | null) => void;
  showPrices: boolean;
  mobile: boolean;
}) {
  const pop = useSelectPopover(mobile, "belowEnd");
  const value = pick == null ? "None" : showPrices ? `${pick.optionLabel} (${markupText(pick)})` : pick.optionLabel;
  const choose = (optionId: string | null) => {
    onPick(optionId);
    pop.close();
  };

  return (
    <>
      <ListItem
        isClickable
        size="compact"
        isPressed={pop.open}
        onClick={(event: MouseEvent<HTMLDivElement>) => pop.toggle(event.currentTarget)}
        variant="title"
        title={modifier.name}
        slotRight={<ItemValue value={value} />}
      />
      <SelectPopoverList
        pop={pop}
        mobile={mobile}
        title={modifier.name}
        // "Only shown when there are more than 8 items on the list. None doesn't count."
        searchable={modifier.options.length > 8}
        searchPlaceholder="Option..."
        noResultsCaption="No options match"
      >
        <SelectListItemGroup>
          <SelectListItem label="None" selected={pick == null} onClick={() => choose(null)} />
          {modifier.options.map((option) => (
            <SelectListItem
              key={option.id}
              label={option.label}
              searchText={option.label}
              tag={showPrices ? markupText(option) : undefined}
              selected={pick?.optionId === option.id}
              onClick={() => choose(option.id)}
            />
          ))}
        </SelectListItemGroup>
      </SelectPopoverList>
    </>
  );
}
