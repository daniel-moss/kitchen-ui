import { MouseEvent, ReactNode, useState } from "react";

import Menu from "../../../components/Menu/Menu";
import MenuItem from "../../../components/Menu/MenuItem";
import MenuItemGroup from "../../../components/Menu/MenuItemGroup";
import DrawerHeader from "../../../components/Popover/DrawerHeader";
import PopoverHeaderContent from "../../../components/Popover/PopoverHeaderContent";
import PopoverHeaderText from "../../../components/Popover/PopoverHeaderText";
import { useAnchoredMenu } from "../anchoredMenu";
import { slot } from "../helpers";

import styles from "./Modifiers.module.scss";

// The ⋯ menu of a modifier row and of an option card (Figma 3366-33240 /
// 3366-33246): Edit, then Delete in a group of its own. One menu per LIST; the
// row it was opened from is its target. The mobile drawer is titled after it.
//
// `menu` must render OUTSIDE the panel or dialog that holds the rows — the
// desktop card is `position: fixed`, and both of those can move.

interface RowMenuOptions<T> {
  mobile: boolean;
  titleOf: (target: T) => string;
  onEdit: (target: T) => void;
  onDelete: (target: T) => void;
}

export default function useRowMenu<T>({ mobile, titleOf, onEdit, onDelete }: RowMenuOptions<T>) {
  const anchored = useAnchoredMenu(!mobile, "end");
  const [target, setTarget] = useState<T | null>(null);

  const pick = (action: (target: T) => void) => () => {
    anchored.close();
    if (target != null) action(target);
  };

  const body = (
    <>
      <MenuItemGroup>
        <MenuItem label="Edit" slotLeft={slot("pen")} onClick={pick(onEdit)} />
      </MenuItemGroup>
      <MenuItemGroup>
        <MenuItem danger label="Delete" slotLeft={slot("trash-can")} onClick={pick(onDelete)} />
      </MenuItemGroup>
    </>
  );

  const menu: ReactNode = mobile ? (
    <Menu
      open={anchored.open}
      onClose={anchored.close}
      drawerHeader={
        <DrawerHeader>
          <PopoverHeaderContent>
            <PopoverHeaderText variant="title" title={target != null ? titleOf(target) : ""} />
          </PopoverHeaderContent>
        </DrawerHeader>
      }
      breakpoint="mobile"
    >
      {body}
    </Menu>
  ) : (
    anchored.pos != null && (
      <div
        ref={anchored.cardRef}
        className={styles.anchoredMenu}
        style={{ top: anchored.pos.top, left: anchored.pos.left, right: anchored.pos.right }}
      >
        <Menu open={anchored.open} onClose={anchored.close} breakpoint="desktop">
          {body}
        </Menu>
      </div>
    )
  );

  return {
    menu,
    close: anchored.close,
    isOpenFor: (row: T) => anchored.open && target === row,
    openFor: (row: T, event: MouseEvent<HTMLButtonElement>) => {
      // The row or card behind the button opens the edit form — the menu must not.
      event.stopPropagation();
      setTarget(row);
      anchored.onActions(event);
    },
  };
}
