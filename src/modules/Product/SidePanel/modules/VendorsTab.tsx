import { MouseEvent, useMemo, useState } from "react";

import Avatar from "../../../../components/Avatar/Avatar";
import AvatarVendor from "../../../../components/Avatar/AvatarVendor";
import DisplayModule from "../../../../components/DisplayModule/DisplayModule";
import EmptyState from "../../../../components/EmptyState/EmptyState";
import IconButton from "../../../../components/IconButton/IconButton";
import ItemGroup from "../../../../components/ItemGroup/ItemGroup";
import ItemTextBlock from "../../../../components/ItemText/ItemText/ItemTextBlock";
import ListItem from "../../../../components/ListItem/ListItem";
import Menu from "../../../../components/Menu/Menu";
import MenuItem from "../../../../components/Menu/MenuItem";
import MenuItemGroup from "../../../../components/Menu/MenuItemGroup";
import DrawerHeader from "../../../../components/Popover/DrawerHeader";
import PopoverHeaderContent from "../../../../components/Popover/PopoverHeaderContent";
import PopoverHeaderText from "../../../../components/Popover/PopoverHeaderText";
import Prompt from "../../../../components/Prompt/Prompt";
import HoverTooltip from "../../../../components/Tooltip/HoverTooltip";
import { CatalogLink } from "../../../../data/db";
import { joinWithSeparator } from "../../../../utils/textSeparator";
import { useAnchoredMenu } from "../../../shared/anchoredMenu";
import { slot } from "../../../shared/helpers";
import { NewProductVendorCost } from "../../NewProductForm/NewProductForm.types";
import { money } from "../../NewProductForm/productRules";
import { sortVendorCosts } from "../vendorCostRules";

import styles from "../ProductPanel.module.scss";

// The "Vendors" tab (Figma 3200-51187, Daniel 2026-12-21) — it replaced the
// "Vendor costs" tab. Two DisplayModules:
//
//   Catalogs   the product's links to vendor store catalogs (production
//              "Vendor Catalog Connections"). Only shown when links exist.
//              Newest connection first; disconnecting / reconnecting does not
//              move a row. Row: letter avatar (the item's first character)
//              with a connected (circle-check) / disconnected (ban) add-on ·
//              the catalog ITEM's name · "catalog · SKU x" (SKU only when it
//              exists). Not clickable; ⋯ = View catalog item · Disconnect, or
//              View catalog item · Reconnect.
//   Costs      what each vendor charges. Only shown with "Vendor List" ≥
//              Restricted. Preferred on top, then A → Z. "+" in the header
//              (edit permission, active product) opens the Vendors list. A row
//              opens its edit Dialog; ⋯ = Edit · Make preferred · Delete.
//              A row SYNCED from a connected catalog (syncedCatalogOf) shows
//              "from <catalog>", is not clickable, cannot be edited or
//              deleted — its ⋯ only offers Make preferred, and a preferred
//              synced row has no ⋯ at all.
//
// The tab hides when BOTH modules are hidden. The panel owns the cost row
// menu, the cost Dialog and the delete Prompts; this file owns the catalog
// row menu and the Disconnect Prompt.

/** One cost row as the tab shows it: the row plus the catalog it syncs from. */
export interface VendorCostRow extends NewProductVendorCost {
  syncedFrom: string | null;
}

interface CatalogRowProps {
  link: CatalogLink;
  mobile: boolean;
  /** "View catalog item" — Pricebook View Full (+ Settings View ≥ Restricted in production). */
  canViewItem: boolean;
  /** Disconnect / Reconnect — Pricebook Edit Full, active product. */
  canChange: boolean;
  onDisconnect: (link: CatalogLink) => void;
  onReconnect: (link: CatalogLink) => void;
  breakpoint: "desktop" | "mobile";
}

function CatalogRow({ link, mobile, canViewItem, canChange, onDisconnect, onReconnect, breakpoint }: CatalogRowProps) {
  const menu = useAnchoredMenu(!mobile, "end");
  const [confirming, setConfirming] = useState(false);

  const avatar = (
    <Avatar
      size="xl"
      content="letters"
      characters={link.itemName.trim().charAt(0) || "?"}
      addOn="icon"
      addOnIcon={link.isConnected ? "circle-check" : "ban"}
      addOnIconColor={link.isConnected ? "var(--jade-9)" : "var(--gray-a9)"}
    />
  );

  const view = canViewItem ? (
    <MenuItem
      label="View catalog item"
      slotLeft={slot("arrow-up-right")}
      onClick={() => {
        // The demo has no catalog item page (production: Settings → Catalogs).
        menu.close();
      }}
    />
  ) : null;

  const menuBody = link.isConnected ? (
    <>
      {view && <MenuItemGroup>{view}</MenuItemGroup>}
      {canChange && (
        <MenuItemGroup>
          <MenuItem
            danger
            label="Disconnect"
            slotLeft={slot("ban")}
            onClick={() => {
              menu.close();
              setConfirming(true);
            }}
          />
        </MenuItemGroup>
      )}
    </>
  ) : (
    <MenuItemGroup>
      {view}
      {canChange && (
        <MenuItem
          label="Reconnect"
          slotLeft={slot("refresh")}
          onClick={() => {
            menu.close();
            onReconnect(link);
          }}
        />
      )}
    </MenuItemGroup>
  );
  const hasMenu = canViewItem || canChange;

  return (
    <>
      <ListItem
        variant="titleCaption"
        avatar={avatar}
        title={link.itemName}
        caption={joinWithSeparator(link.catalogName, link.sku !== "" ? `SKU ${link.sku}` : null)}
        slotRight={
          hasMenu ? (
            <IconButton
              icon="ellipsis"
              variant="ghost"
              size="md"
              aria-label="Catalog actions"
              isPressed={menu.open}
              noDebounce
              onClick={(event: MouseEvent<HTMLButtonElement>) => menu.onActions(event)}
            />
          ) : undefined
        }
      />
      {mobile ? (
        <Menu
          open={menu.open}
          onClose={menu.close}
          drawerHeader={
            <DrawerHeader>
              <PopoverHeaderContent>
                <PopoverHeaderText variant="title" title={link.itemName} />
              </PopoverHeaderContent>
            </DrawerHeader>
          }
          breakpoint="mobile"
        >
          {menuBody}
        </Menu>
      ) : (
        menu.pos != null && (
          <div ref={menu.cardRef} className={styles.anchoredMenu} style={{ top: menu.pos.top, left: menu.pos.left, right: menu.pos.right }}>
            <Menu open={menu.open} onClose={menu.close} breakpoint="desktop">
              {menuBody}
            </Menu>
          </div>
        )
      )}
      {/* Figma 3427-28908 / 3427-28910. */}
      <Prompt
        open={confirming}
        title="Disconnect catalog?"
        body={`${link.itemName} will stop getting updates from ${link.catalogName}, such as cost changes. You can reconnect it at any time.`}
        actionLabel="Disconnect"
        actionVariant="danger"
        actionIcon="ban"
        onAction={() => {
          setConfirming(false);
          onDisconnect(link);
        }}
        onCancel={() => setConfirming(false)}
        breakpoint={breakpoint}
      />
    </>
  );
}

interface VendorsTabProps {
  links: CatalogLink[];
  /** False = no "Costs" module ("Vendor List" < Restricted). */
  showCosts: boolean;
  costs: VendorCostRow[];
  nameOf: (vendorId: string) => string;
  mobile: boolean;
  breakpoint: "desktop" | "mobile";
  canViewCatalogItem: boolean;
  /** Pricebook Edit Full on an ACTIVE product: add, edit, menus, disconnect. */
  canEdit: boolean;
  onAdd: () => void;
  onEdit: (vendorId: string) => void;
  onMenu: (vendorId: string, event: MouseEvent<HTMLButtonElement>) => void;
  menuVendorId?: string | null;
  onDisconnect: (link: CatalogLink) => void;
  onReconnect: (link: CatalogLink) => void;
  isLoading?: boolean;
}

export default function VendorsTab({
  links,
  showCosts,
  costs,
  nameOf,
  mobile,
  breakpoint,
  canViewCatalogItem,
  canEdit,
  onAdd,
  onEdit,
  onMenu,
  menuVendorId,
  onDisconnect,
  onReconnect,
  isLoading = false,
}: VendorsTabProps) {
  const sortedLinks = useMemo(() => [...links].sort((a, b) => b.connectedAt.localeCompare(a.connectedAt)), [links]);
  const sortedCosts = useMemo(() => sortVendorCosts(costs, nameOf) as VendorCostRow[], [costs, nameOf]);

  const vendorAvatar = (preferred = false) => <AvatarVendor size="xl" addOn={preferred ? "preferred" : "none"} />;

  const costRow = (cost: VendorCostRow) => {
    const synced = cost.syncedFrom != null;
    const clickable = canEdit && !synced;
    // A preferred synced row has nothing left to do: no ⋯.
    const hasMenu = canEdit && !(synced && cost.isPreferred);
    const right = (
      <ItemTextBlock
        align="right"
        variant={cost.partNumber !== "" ? "titleCaption" : "title"}
        title={money(cost.cost)}
        caption={cost.partNumber !== "" ? cost.partNumber : undefined}
      />
    );
    const menuButton = hasMenu ? (
      <IconButton
        icon="ellipsis"
        variant="ghost"
        size="md"
        aria-label="Vendor cost actions"
        isPressed={menuVendorId === cost.vendorId}
        noDebounce
        onClick={(event: MouseEvent<HTMLButtonElement>) => {
          // The row behind it opens the edit Dialog — the menu must not.
          event.stopPropagation();
          onMenu(cost.vendorId, event);
        }}
      />
    ) : undefined;
    const common = {
      variant: synced ? ("titleCaption" as const) : ("title" as const),
      avatar: vendorAvatar(cost.isPreferred),
      title: nameOf(cost.vendorId),
      caption: synced ? `from ${cost.syncedFrom}` : undefined,
      right,
      slotRight: menuButton,
    };
    return clickable ? (
      <ListItem key={cost.vendorId} {...common} isClickable isPressed={menuVendorId === cost.vendorId} onClick={() => onEdit(cost.vendorId)} />
    ) : (
      <ListItem key={cost.vendorId} {...common} />
    );
  };

  const catalogsModule =
    // Not while loading (Figma 3416-25559): it cannot know yet whether links exist.
    !isLoading && links.length > 0 ? (
      <DisplayModule
        title="Catalogs"
        bodyPadded={false}
        content={
          <ItemGroup>
            {sortedLinks.map((link) => (
                <CatalogRow
                  key={link.catalogName}
                  link={link}
                  mobile={mobile}
                  canViewItem={canViewCatalogItem}
                  canChange={canEdit}
                  onDisconnect={onDisconnect}
                  onReconnect={onReconnect}
                  breakpoint={breakpoint}
                />
              ))}
          </ItemGroup>
        }
      />
    ) : null;

  const costsModule = showCosts ? (
    <DisplayModule
      title="Vendor costs"
      bodyPadded={false}
      slotRight={
        canEdit && !isLoading ? (
          <HoverTooltip text="Add vendor cost">
            <IconButton icon="plus" variant="ghost" size="md" aria-label="Add vendor cost" onClick={onAdd} />
          </HoverTooltip>
        ) : undefined
      }
      content={
        isLoading ? (
          <ItemGroup>
            {[0, 1, 2].map((index) => (
              <ListItem key={index} variant="titleCaption" avatar={vendorAvatar()} title="" caption="" isLoading />
            ))}
          </ItemGroup>
        ) : costs.length === 0 ? (
          <EmptyState caption="No vendor costs" />
        ) : (
          <ItemGroup>{sortedCosts.map(costRow)}</ItemGroup>
        )
      }
    />
  ) : null;

  return (
    <>
      {catalogsModule}
      {costsModule}
    </>
  );
}
