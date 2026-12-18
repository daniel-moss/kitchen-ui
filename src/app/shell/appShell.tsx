import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

import BottomBarNav from "../../components/BottomBarNav/BottomBarNav";
import BottomBarNavItem from "../../components/BottomBarNav/BottomBarNavItem";
import { Icon } from "../../components/Icon/Icon";
import Menu from "../../components/Menu/Menu";
import MenuItem from "../../components/Menu/MenuItem";
import MenuItemGroup from "../../components/Menu/MenuItemGroup";
import SidebarNav from "../../components/SidebarNav/SidebarNav";
import SidebarNavItem from "../../components/SidebarNav/SidebarNavItem";
import SidebarNavItemGroup from "../../components/SidebarNav/SidebarNavItemGroup";
import { users } from "../../data/users";
import { COMPANY } from "../../data/db";
import companyLogoLight from "../../assets/sources/roopairs-light.svg";
import { semanticIcons } from "../../styles/semanticIcons";
import { noop } from "../../stories/helpers";

import { canCreate, canOpenPage } from "./access";
import { useNewJob } from "./newJob";
import { useNewLaborRate } from "./laborRates";
import { useNewDiscount } from "./discounts";
import { useNewOtherCharge } from "./otherCharges";
import { useNewProduct } from "./products";
import { useNewTaxRate } from "./taxRates";

import styles from "../App.module.scss";

// The prototype's shared APP SHELL — everything the list pages (Jobs,
// Estimates and Invoices) stand inside: the sidebar, the mobile bottom bar,
// and the two positioning hooks the pages' floating cards and tables share.
// Split out of the Jobs page on 2026-09-11, when the Estimates page arrived —
// one copy, every page, and no page is the home for shell chrome any more.

/**
 * The prototype's pages. The sidebar and the bottom bar navigate between them.
 *
 * "menu" is MOBILE ONLY — it is the mobile counterpart of the desktop sidebar
 * (see `MenuPage`), so on desktop it resolves back to the Jobs list.
 */
export type Page =
  | "menu"
  | "jobs"
  | "series"
  | "estimates"
  | "invoices"
  | "creditNotes"
  | "pos"
  | "bills"
  | "vendors"
  | "clients"
  | "labor"
  | "products"
  | "other"
  | "discounts"
  | "taxRates"
  | "settings";

// MenuItem left icon (square 16px box) — same helper the other prototypes use.
const slot = (icon: string) => <Icon icon={icon} container="square" />;

// ---- SidebarNav config (display only) --------------------------------------

/**
 * The SERVICE COMPANY whose app this is. The header carries its name and logo —
 * it used to read "Workspace", which is the shell's word for the thing rather
 * than the company's own name (Daniel, 2026-09-28).
 *
 * The company is Roopairs, and its branches — San Francisco, Los Angeles,
 * Portland — are its offices, in the database.
 *
 * FLAGGED, unchanged: with a SINGLE entry `SidebarNavWorkspaceButton` is
 * non-interactive and drops its `angles-up-down` icon. The Menu page node
 * (22623-9553) draws the icon, i.e. it assumes more than one. Daniel decided
 * 2026-09-25 not to invent a second company.
 *
 * FLAGGED, new: the logo has a light and a dark artwork, but the button takes
 * ONE `imageSrc` and builds the avatar itself, so the header cannot follow the
 * theme the way `SourceAvatar` does. It wears the light-theme tile. Making it
 * theme-aware is a change to the DS component.
 *
 * A FUNCTION since 2026-11-12: the "Demo settings" page changes the name and
 * the logo at run time. No logo → the button shows the name's first letter.
 */
export const workspaces = () => [
  { id: "1", name: COMPANY.name, imageSrc: COMPANY.logo != null ? companyLogoLight : undefined },
];

/** The signed-in user. The header shows the avatar; the menu shows name + email. */
export const PROFILE = { name: "Lorne Riddle", email: "email@address.com", avatarSrc: users[0].avatar };

export const profileMenu = (
  <>
    <MenuItemGroup>
      <MenuItem label="Settings" slotLeft={slot("gear")} />
    </MenuItemGroup>
    <MenuItemGroup>
      <MenuItem label="Help center" slotLeft={slot("circle-question")} />
      <MenuItem label="Contact support" slotLeft={slot("headset")} />
      <MenuItem label="Request feature" slotLeft={slot("circle-info")} />
      <MenuItem label="What's new" slotLeft={slot("bullhorn")} />
    </MenuItemGroup>
    <MenuItemGroup>
      <MenuItem label="Log out" slotLeft={slot("arrow-right-from-bracket")} danger />
    </MenuItemGroup>
  </>
);

// The Create menu's items. A FUNCTION since 2026-09-28, because "Job" now opens
// the "New job" form — the same menu is used by the sidebar's Create button
// (desktop card) and by the bottom bar's Create (mobile drawer), so both get
// their handlers from one place. "Tax rate" joined it on 2026-10-05, "Labor
// rate" on 2026-10-08.
export const createMenu = ({
  onCreateJob,
  onCreateLaborRate,
  onCreateProduct,
  onCreateOtherCharge,
  onCreateDiscount,
  onCreateTaxRate,
}: {
  onCreateJob: () => void;
  onCreateLaborRate: () => void;
  onCreateProduct: () => void;
  onCreateOtherCharge: () => void;
  onCreateDiscount: () => void;
  onCreateTaxRate: () => void;
}) => (
  // Each entry follows the signed-in user's Create permission (2026-12-15);
  // a parent whose sub-menu has nothing left disappears with it.
  <MenuItemGroup>
    {canCreate("estimates") && <MenuItem label="Estimate" slotLeft={slot(semanticIcons.estimate)} />}
    {canCreate("jobs") && (
      <MenuItem
        label="Job"
        slotLeft={slot(semanticIcons.job)}
        subMenu={
          <MenuItemGroup>
            <MenuItem label="Job" slotLeft={slot(semanticIcons.job)} onClick={onCreateJob} />
            {/* "Series", not "Job series" (Daniel, 2026-09-14) — the sub-menu's
                title already says "Create job", like the sidebar stack's short
                labels (Requests / Jobs / Series). */}
            <MenuItem label="Series" slotLeft={slot(semanticIcons.series)} />
          </MenuItemGroup>
        }
        subMenuTitle="Create job"
      />
    )}
    {canCreate("invoices") && (
      <MenuItem
        label="Invoice"
        slotLeft={slot(semanticIcons.invoice)}
        subMenu={
          <MenuItemGroup>
            <MenuItem label="Invoice" slotLeft={slot(semanticIcons.invoice)} />
            <MenuItem label="Credit note" slotLeft={slot(semanticIcons.creditNote)} />
          </MenuItemGroup>
        }
        subMenuTitle="Create invoice"
      />
    )}
    <MenuItem label="Purchase order" slotLeft={slot(semanticIcons.purchaseOrder)} />
    <MenuItem label="Bill" slotLeft={slot(semanticIcons.bill)} />
    <MenuItem label="Vendor" slotLeft={slot(semanticIcons.vendor)} />
    <MenuItem label="Client" slotLeft={slot(semanticIcons.clientGeneric)} />
    {canCreate("pricebook") && (
      <MenuItem
        label="Pricebook item"
        slotLeft={slot(semanticIcons.pricebook)}
        subMenu={
          <MenuItemGroup>
            <MenuItem label="Labor rate" slotLeft={slot(semanticIcons.laborRate)} onClick={onCreateLaborRate} />
            <MenuItem label="Product" slotLeft={slot(semanticIcons.product)} onClick={onCreateProduct} />
            <MenuItem label="Other charge" slotLeft={slot(semanticIcons.other)} onClick={onCreateOtherCharge} />
            <MenuItem label="Discount" slotLeft={slot(semanticIcons.discount)} onClick={onCreateDiscount} />
            <MenuItem label="Tax rate" slotLeft={slot(semanticIcons.taxRate)} onClick={onCreateTaxRate} />
          </MenuItemGroup>
        }
        subMenuTitle="Create pricebook item"
      />
    )}
  </MenuItemGroup>
);

// The nav items BELOW the built-in Search row (SidebarNav renders Search
// itself when `onSearchClick` is set). NINE items navigate since 2026-09-16
// — "Estimates", the Jobs stack's "Jobs" and "Series" sub-items, the
// Invoices stack's "Invoices" and "Credit notes" sub-items, and the
// top-level "Purchase orders", "Bills", "Vendors" and "Clients" switch the
// page and carry the active state; everything else stays display-only.
//
// The Jobs and Invoices stacks are CONTROLLED by the page (see `Sidebar`):
// each collapses when the user navigates out of it.
type ControlledStack = { open: boolean; onOpenChange: (next: boolean) => void };

export const navContent = (
  page: Page,
  onNavigate: (next: Page) => void,
  jobsStack: ControlledStack,
  invoicesStack: ControlledStack,
  pricebookStack: ControlledStack,
) => (
  <>
    <SidebarNavItem icon="house">Home</SidebarNavItem>
    {/* An object's pages show only with its List = Full (2026-12-15) —
        production's navigation rule. A stack with no page left goes too. */}
    {canOpenPage("estimates") && (
      <SidebarNavItem
        icon={semanticIcons.estimate}
        active={page === "estimates"}
        onClick={() => onNavigate("estimates")}
      >
        Estimates
      </SidebarNavItem>
    )}
    {canOpenPage("jobs") && (
      <SidebarNavItemGroup
        icon={semanticIcons.job}
        label="Jobs"
        open={jobsStack.open}
        onOpenChange={jobsStack.onOpenChange}
      >
        <SidebarNavItem type="stackItem">Requests</SidebarNavItem>
        <SidebarNavItem type="stackItem" active={page === "jobs"} onClick={() => onNavigate("jobs")}>
          Jobs
        </SidebarNavItem>
        <SidebarNavItem type="stackItem" active={page === "series"} onClick={() => onNavigate("series")}>
          Series
        </SidebarNavItem>
      </SidebarNavItemGroup>
    )}
    {canOpenPage("invoices") && (
      <SidebarNavItemGroup
        icon={semanticIcons.invoice}
        label="Invoices"
        open={invoicesStack.open}
        onOpenChange={invoicesStack.onOpenChange}
      >
        <SidebarNavItem type="stackItem" active={page === "invoices"} onClick={() => onNavigate("invoices")}>
          Invoices
        </SidebarNavItem>
        <SidebarNavItem type="stackItem" active={page === "creditNotes"} onClick={() => onNavigate("creditNotes")}>
          Credit notes
        </SidebarNavItem>
      </SidebarNavItemGroup>
    )}
    {/* Navigates since 2026-09-15 — the POs page. A top-level item like
        Bills: POs are the buying side of the vendor relationship, so no
        group collapses around it. The sidebar spells the name out (the
        design's own copy); the page's title says "POs". */}
    <SidebarNavItem icon={semanticIcons.purchaseOrder} active={page === "pos"} onClick={() => onNavigate("pos")}>
      Purchase orders
    </SidebarNavItem>
    {/* Navigates since 2026-09-15 — the Bills page. A top-level item, not a
        stack: bills are the vendors' side (accounts payable), so no group
        collapses around it. */}
    <SidebarNavItem icon={semanticIcons.bill} active={page === "bills"} onClick={() => onNavigate("bills")}>
      Bills
    </SidebarNavItem>
    {/* Navigates since 2026-09-15 — the Vendors page. A top-level item like
        Bills and Purchase orders: the third of the vendor-side trio. */}
    {canOpenPage("vendors") && (
      <SidebarNavItem icon={semanticIcons.vendor} active={page === "vendors"} onClick={() => onNavigate("vendors")}>
        Vendors
      </SidebarNavItem>
    )}
    {/* Navigates since 2026-09-16 — the Clients page, the customer
        directory. A top-level item like Vendors. */}
    <SidebarNavItem icon={semanticIcons.clientGeneric} active={page === "clients"} onClick={() => onNavigate("clients")}>
      Clients
    </SidebarNavItem>
    {/* ALL FIVE pricebook types navigate since 2026-09-16 — Labor rates and
        Products first, then Other, Discounts and Tax rates later the same
        day. The stack is the first in the sidebar with no display-only
        children left, and it follows the page like the Jobs and Invoices
        ones. */}
    {canOpenPage("labor") && (
      <SidebarNavItemGroup
        icon={semanticIcons.pricebook}
        label="Pricebook"
        open={pricebookStack.open}
        onOpenChange={pricebookStack.onOpenChange}
      >
        <SidebarNavItem type="stackItem" active={page === "labor"} onClick={() => onNavigate("labor")}>
          Labor rates
        </SidebarNavItem>
        <SidebarNavItem type="stackItem" active={page === "products"} onClick={() => onNavigate("products")}>
          Products
        </SidebarNavItem>
        <SidebarNavItem type="stackItem" active={page === "other"} onClick={() => onNavigate("other")}>
          Other charges
        </SidebarNavItem>
        <SidebarNavItem type="stackItem" active={page === "discounts"} onClick={() => onNavigate("discounts")}>
          Discounts
        </SidebarNavItem>
        <SidebarNavItem type="stackItem" active={page === "taxRates"} onClick={() => onNavigate("taxRates")}>
          Tax rates
        </SidebarNavItem>
      </SidebarNavItemGroup>
    )}
    {/* NINE items since 2026-09-26 (Daniel), in the order the Mobile menu
        page's overflow board draws them (22623-10051). They are display-only,
        like the rest of the Reports stack — the reports themselves are not
        built. It was three items until now, which is why the desktop sidebar
        never overflowed; with nine it does, on both shells.

        COPY FIX, flagged: the node says "Account payable". Production spells
        it "Accounts Payable" everywhere (core/test_views.py, the QuickBooks
        account types), and the node's own next row is "Accounts receivable" —
        so the singular is a slip. Using "Accounts payable". */}
    <SidebarNavItemGroup icon={semanticIcons.reports} label="Reports">
      <SidebarNavItem type="stackItem">Clients &amp; locations</SidebarNavItem>
      <SidebarNavItem type="stackItem">Accounts payable</SidebarNavItem>
      <SidebarNavItem type="stackItem">Jobs</SidebarNavItem>
      <SidebarNavItem type="stackItem">Accounts receivable</SidebarNavItem>
      <SidebarNavItem type="stackItem">Inventory</SidebarNavItem>
      <SidebarNavItem type="stackItem">Equipment</SidebarNavItem>
      <SidebarNavItem type="stackItem">Technicians</SidebarNavItem>
      <SidebarNavItem type="stackItem">Users</SidebarNavItem>
      <SidebarNavItem type="stackItem">Whiteboard</SidebarNavItem>
    </SidebarNavItemGroup>
  </>
);

// "Demo settings" (2026-11-12) is a DEMO TOOL, not product UI — no Figma draws
// it. It opens the page where the service company's settings are switched (see
// `DemoSettingsPage`). It sits with the pinned bottom items so it is reachable
// from every page on both shells, and stays out of the product's own list.
export const bottomItems = (page: Page, onNavigate: (next: Page) => void) => (
  <>
    <SidebarNavItem icon="sliders" active={page === "settings"} onClick={() => onNavigate("settings")}>
      Demo settings
    </SidebarNavItem>
    <SidebarNavItem icon="circle-question">Help center</SidebarNavItem>
    <SidebarNavItem icon="bullhorn">What&apos;s new</SidebarNavItem>
  </>
);

// ---- the sidebar -----------------------------------------------------------

// The DS `SidebarNav` (Daniel, 2026-09-03 — the hand-assembled copy is gone).
// Everything the old local build did by hand is the component's own behavior
// now: the 60px header, Create on top of the item list with its right-opening
// top-aligned menu card, the built-in Search item (rendered when
// `onSearchClick` is set; its hot key follows the OS), the 1px row rhythm,
// the pinned bottom items and the medium (--gray-a4) edge divider.
//
// `breakpoint="desktop"` keeps the sidebar rendered (and its menus on their
// card presentation) whatever the canvas width is — the component returns
// null on mobile otherwise, and the context it provides carries the value to
// the workspace / profile buttons.
//
// `imageSrc` gives the 28px object avatar a picture instead of the name's
// first letter (Daniel, 2026-08-17). The image is the COMPANY LOGO since
// 2026-09-28 — the same Roopairs artwork the source avatars use.
export const Sidebar = ({ page, onNavigate }: { page: Page; onNavigate: (next: Page) => void }) => {
  // The stack follows the PAGE (Daniel, 2026-09-11): "when the user goes to a
  // page out of the current NavItem group, the group collapses automatically".
  // Leaving the Jobs stack for Estimates closes it; coming back opens it.
  //
  // CONTROLLED, not forced: the group is re-synced only when the page crosses
  // in or out of it, so a stack the user opened BY HAND while another page is
  // active stays open — `onOpenChange` writes the same state the page writes.
  // Only the group holding the page being left collapses, which is what the
  // rule says; the display-only stacks (Pricebook, Reports) keep whatever the
  // user set. The Invoices stack joined the rule on 2026-09-14, when the
  // Invoices page arrived.
  //
  // FLAGGED: this is consumer wiring, because only the consumer knows what the
  // active page is — the DS `SidebarNavItemGroup` cannot see it. If the rule
  // should hold for every app automatically, the DS component would have to
  // watch its children's `active` props, which is a DS change to approve, not
  // a prototype one.
  // The Jobs stack holds TWO pages since 2026-09-14 — Jobs and Series — so
  // it stays open while either is active.
  const pageInJobsStack = page === "jobs" || page === "series";
  const [jobsOpen, setJobsOpen] = useState(pageInJobsStack);
  useEffect(() => {
    setJobsOpen(pageInJobsStack);
  }, [pageInJobsStack]);
  // The Invoices stack holds TWO pages since 2026-09-14 — Invoices and Credit
  // notes — so it stays open while either is active.
  const pageInInvoicesStack = page === "invoices" || page === "creditNotes";
  const [invoicesOpen, setInvoicesOpen] = useState(pageInInvoicesStack);
  useEffect(() => {
    setInvoicesOpen(pageInInvoicesStack);
  }, [pageInInvoicesStack]);
  // The Pricebook stack holds ALL FIVE of its pages since 2026-09-16, so it
  // stays open while any pricebook list is active.
  const pageInPricebookStack =
    page === "labor" || page === "products" || page === "other" || page === "discounts" || page === "taxRates";
  const [pricebookOpen, setPricebookOpen] = useState(pageInPricebookStack);
  useEffect(() => {
    setPricebookOpen(pageInPricebookStack);
  }, [pageInPricebookStack]);

  const openNewJob = useNewJob();
  const openNewLaborRate = useNewLaborRate();
  const openNewProduct = useNewProduct();
  const openNewOtherCharge = useNewOtherCharge();
  const openNewDiscount = useNewDiscount();
  const openNewTaxRate = useNewTaxRate();

  return (
    <SidebarNav
      breakpoint="desktop"
      workspaces={workspaces()}
      profileName={PROFILE.name}
      profileEmail={PROFILE.email}
      profileAvatarSrc={PROFILE.avatarSrc}
      profileMenu={profileMenu}
      onSearchClick={noop}
      createMenu={createMenu({
        onCreateJob: openNewJob,
        onCreateLaborRate: openNewLaborRate,
        onCreateProduct: openNewProduct,
        onCreateOtherCharge: openNewOtherCharge,
        onCreateDiscount: openNewDiscount,
        onCreateTaxRate: openNewTaxRate,
      })}
      bottomItems={bottomItems(page, onNavigate)}
    >
      {navContent(
        page,
        onNavigate,
        { open: jobsOpen, onOpenChange: setJobsOpen },
        { open: invoicesOpen, onOpenChange: setInvoicesOpen },
        { open: pricebookOpen, onOpenChange: setPricebookOpen },
      )}
    </SidebarNav>
  );
};

// ---- the mobile bottom bar --------------------------------------------------

// The design's bar holds Home · Jobs · Create · Search · Menu and has NO
// Estimates, Invoices or Credit notes item — those lists are reached through
// "Menu" (the `MenuPage`, built 2026-09-26). So on those pages no item in the
// bar is active, and "Jobs" navigates back to the Jobs list — FLAGGED: say the
// word if the bar should behave differently there.
//
// "Menu" is a DESTINATION, not a drawer trigger: it navigates to the Menu page
// and stays active while you are on it, like every other item here.
//
// "Create" IS a drawer trigger (wired 2026-09-28): the mobile counterpart of
// the sidebar's Create button, which does not exist here — SidebarNav renders
// on desktop only. It opens the SAME create menu, as the Menu drawer titled
// "Create", so "Job" reaches the "New job" form from both shells.
export const AppBottomBar = ({ page, onNavigate }: { page: Page; onNavigate: (next: Page) => void }) => {
  const [createOpen, setCreateOpen] = useState(false);
  const openNewJob = useNewJob();
  const openNewLaborRate = useNewLaborRate();
  const openNewProduct = useNewProduct();
  const openNewOtherCharge = useNewOtherCharge();
  const openNewDiscount = useNewDiscount();
  const openNewTaxRate = useNewTaxRate();

  return (
    <>
      <BottomBarNav breakpoint="mobile" className={styles.bottomBar}>
        <BottomBarNavItem icon="house" label="Home" />
        {canOpenPage("jobs") && (
          <BottomBarNavItem
            icon={semanticIcons.job}
            label="Jobs"
            active={page === "jobs"}
            onClick={() => onNavigate("jobs")}
          />
        )}
        {/* A PLAIN item since 2026-09-03 (Daniel + node 1502-14983): bare
            `plus`, regular weight — the Create adjustment (`strong`,
            circle-plus) is gone from the design and the component. */}
        <BottomBarNavItem icon="plus" label="Create" onClick={() => setCreateOpen(true)} />
        <BottomBarNavItem icon="magnifying-glass" label="Search" />
        <BottomBarNavItem
          icon="bars"
          label="Menu"
          active={page === "menu"}
          onClick={() => onNavigate("menu")}
        />
      </BottomBarNav>

      <Menu open={createOpen} onClose={() => setCreateOpen(false)} title="Create" breakpoint="mobile">
        {createMenu({
          onCreateJob: () => {
            setCreateOpen(false);
            openNewJob();
          },
          onCreateLaborRate: () => {
            setCreateOpen(false);
            openNewLaborRate();
          },
          onCreateProduct: () => {
            setCreateOpen(false);
            openNewProduct();
          },
          onCreateOtherCharge: () => {
            setCreateOpen(false);
            openNewOtherCharge();
          },
          onCreateDiscount: () => {
            setCreateOpen(false);
            openNewDiscount();
          },
          onCreateTaxRate: () => {
            setCreateOpen(false);
            openNewTaxRate();
          },
        })}
      </Menu>
    </>
  );
};

// ---- anchored cards --------------------------------------------------------

// A plain (non-module) class on the Custom dialog's scrim. The dialog portals to
// <body>, so every anchored card here would read a click inside it as "outside";
// `useAnchoredCard` looks for this marker and stays open instead.
export const DIALOG_MARKER = "concept-filters-dialog";

type CardAlign = "left" | "right";

/** Clearance an anchored card keeps from the edge of the screen. Matches
 *  `SUB_MARGIN` in filterUI, which places the menu's hovered option lists. */
const CARD_MARGIN = 8;

// One anchored body portal, shared by everything in this concept that opens next
// to something: the Filters menu (from the view bar's button and from the filter
// bar's plus), a chip's condition menu and value list, and both pages' View
// menu. It is a body portal because a card anchored inside the bars would be
// clipped by their overflow; `position: fixed` from the trigger's rect,
// re-measured on scroll and resize.
export function useAnchoredCard(align: CardAlign = "left", ignoreSelector?: string) {
  const [open, setOpen] = useState(false);
  // `| null` in the type parameter makes the ref MUTABLE: most triggers attach
  // it as a wrapper div's `ref`, but the view bars assign TopBarView's own
  // buttons into it by hand (see the pages' DesktopViewBar components).
  const anchorRef = useRef<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left?: number; right?: number; top: number } | null>(null);

  // The card opens 4px BELOW its trigger — unless it would then run off the
  // bottom of the screen, in which case it slides up until its last row is
  // `CARD_MARGIN` clear of it (2026-09-17). Sliding, not flipping above the
  // trigger: it is the same correction `placeSub` makes for the Filters menu's
  // hovered option lists, so every surface here behaves one way.
  //
  // This can only ever be enough because the DS cards cap their height at the
  // SCREEN as well as at 1000px (Menu / SelectList `.card`). Without that cap a
  // card taller than the window cannot be placed at all: sliding it up hits the
  // top margin and the rest still hangs off the bottom.
  const update = useCallback(() => {
    const rect = anchorRef.current?.getBoundingClientRect();
    if (rect == null) return;
    // `offsetHeight`, not the rect: the card opens under a `scale(0.98)`
    // transition, and the rect would report the scaled height. 0 on the first
    // pass — the portal only renders once `pos` exists — and the ResizeObserver
    // below re-runs this the moment the real card is measurable.
    const height = cardRef.current?.offsetHeight ?? 0;
    let top = rect.bottom + 4;
    if (height > 0 && top + height > window.innerHeight - CARD_MARGIN) {
      top = Math.max(CARD_MARGIN, window.innerHeight - CARD_MARGIN - height);
    }
    // Pinned by the RIGHT edge near the right of the screen, so the card grows
    // leftwards and its own width never has to be measured.
    const next =
      align === "right" ? { right: window.innerWidth - rect.right, top } : { left: rect.left, top };
    setPos((prev) =>
      prev != null && prev.top === next.top && prev.left === next.left && prev.right === next.right
        ? prev
        : next,
    );
  }, [align]);

  useLayoutEffect(() => {
    if (!open) return undefined;
    update();
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
    };
  }, [open, update]);

  // Re-place once the card actually exists, and again whenever it resizes (a
  // search filtering its rows changes its height). `hasPos` is in the deps
  // because the portal — and so `cardRef.current` — appears only after the
  // first `update` has set a position.
  const hasPos = pos != null;
  useLayoutEffect(() => {
    if (!open) return undefined;
    const el = cardRef.current;
    if (el == null) return undefined;
    const ro = new ResizeObserver(() => update());
    ro.observe(el);
    return () => ro.disconnect();
  }, [open, hasPos, update]);

  // A click outside the trigger and the card closes it. `ignoreSelector` spares
  // a card's OWN satellite portals — the Filters menu's hovered option list is a
  // second portal, so it is not inside `cardRef`, and without this ticking an
  // option in it closed the whole menu underneath.
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e: PointerEvent) => {
      const target = e.target as Element;
      if (anchorRef.current?.contains(target) === true) return;
      if (cardRef.current?.contains(target) === true) return;
      // The Custom DIALOG portals to <body>, so it is "outside" EVERY card here
      // — a click on its date field or its Range box closed the dialog, the
      // option list and the Filters menu all at once (Daniel, 2026-08-20). It
      // is a modal these cards opened, so no card ever closes on it; its own
      // scrim and Cancel are what dismiss it.
      if (target.closest?.(`.${DIALOG_MARKER}`) != null) return;
      if (ignoreSelector != null && target.closest?.(ignoreSelector) != null) return;
      setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open, ignoreSelector]);

  return { open, setOpen, anchorRef, cardRef, pos };
}

export type AnchoredCard = ReturnType<typeof useAnchoredCard>;

// ---- one-axis table scrolling (mobile) -------------------------------------

// The table is ONE scroll container that pans both ways, so a diagonal drag
// moves it sideways and down at the same time. On a phone that feels wrong —
// Daniel asked for one direction per gesture (2026-08-16).
//
// There is no CSS for this: `touch-action` is static, and it is intersected
// down the ancestor chain, so nesting a `pan-x` scroller inside a `pan-y` one
// just forbids both. So the axis is locked in JS: the first few pixels of each
// touch decide the direction, and the other axis is pinned to the value it had
// when the gesture started.
//
// The lock lives ONLY while the finger is down. An earlier version held it
// through the momentum phase as well, which killed the flick entirely —
// assigning scrollLeft/scrollTop while iOS is running its inertia aborts the
// inertia. Releasing at `touchend` keeps the momentum fully native, and it
// still travels in one direction, because the drag held the other axis still
// and that is the velocity iOS carries into the flick.
//
// Returns a ref for the element WRAPPING the table — the Table's own root is
// the scroller, and it is that wrapper's only child.
export function useSingleAxisScroll(enabled: boolean) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!enabled) return undefined;
    const el = hostRef.current?.firstElementChild as HTMLElement | null;
    if (el == null) return undefined;

    let axis: "x" | "y" | null = null;
    let startX = 0;
    let startY = 0;
    let lockLeft = 0;
    let lockTop = 0;
    let touching = false;

    const onTouchStart = (e: TouchEvent) => {
      const t = e.touches[0];
      if (t == null) return;
      touching = true;
      axis = null;
      startX = t.clientX;
      startY = t.clientY;
      lockLeft = el.scrollLeft;
      lockTop = el.scrollTop;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (axis != null) return;
      const t = e.touches[0];
      if (t == null) return;
      const dx = Math.abs(t.clientX - startX);
      const dy = Math.abs(t.clientY - startY);
      if (dx < 6 && dy < 6) return; // too small to tell the direction yet
      axis = dx > dy ? "x" : "y";
      // The browser may already have scrolled a little before we decided.
      lockLeft = el.scrollLeft;
      lockTop = el.scrollTop;
    };

    // The lock ends the moment the finger lifts, so the flick-and-release
    // momentum is left completely alone.
    const onTouchEnd = () => {
      touching = false;
      axis = null;
    };

    // Pin the locked-out axis — ONLY while the finger is down. Assigning
    // scrollLeft/scrollTop during iOS's momentum phase aborts the inertia
    // (that is what made the table stop dead on release), so this must never
    // run after touchend. The drag already held the other axis at a standstill,
    // so the momentum iOS starts from carries almost no velocity on it.
    const onScroll = () => {
      if (!touching || axis == null) return;
      if (axis === "x") {
        if (el.scrollTop !== lockTop) el.scrollTop = lockTop;
      } else if (el.scrollLeft !== lockLeft) {
        el.scrollLeft = lockLeft;
      }
    };

    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: true });
    el.addEventListener("touchend", onTouchEnd, { passive: true });
    el.addEventListener("touchcancel", onTouchEnd, { passive: true });
    el.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", onTouchEnd);
      el.removeEventListener("touchcancel", onTouchEnd);
      el.removeEventListener("scroll", onScroll);
    };
  }, [enabled]);

  return hostRef;
}
