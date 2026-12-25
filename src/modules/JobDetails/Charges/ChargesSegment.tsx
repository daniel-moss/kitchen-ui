import { ReactNode, useMemo, useRef, useState } from "react";

import AlertBanner from "../../../components/AlertBanner/AlertBanner";
import AvatarDiscount from "../../../components/Avatar/AvatarDiscount";
import AvatarLaborRate from "../../../components/Avatar/AvatarLaborRate";
import AvatarLive from "../../../components/Avatar/AvatarLive";
import AvatarOther from "../../../components/Avatar/AvatarOther";
import AvatarProduct from "../../../components/Avatar/AvatarProduct";
import Button from "../../../components/Button/Button";
import Counter from "../../../components/Counter/Counter";
import DisplayModule from "../../../components/DisplayModule/DisplayModule";
import EmptyState from "../../../components/EmptyState/EmptyState";
import { Icon } from "../../../components/Icon/Icon";
import IconButton from "../../../components/IconButton/IconButton";
import ItemGroup from "../../../components/ItemGroup/ItemGroup";
import ItemTextBlock from "../../../components/ItemText/ItemText/ItemTextBlock";
import ListItem from "../../../components/ListItem/ListItem";
import Menu from "../../../components/Menu/Menu";
import MenuItem from "../../../components/Menu/MenuItem";
import MenuItemGroup from "../../../components/Menu/MenuItemGroup";
import Prompt from "../../../components/Prompt/Prompt";
import { toast } from "../../../components/Toast/Toaster";
import HoverTooltip from "../../../components/Tooltip/HoverTooltip";
import ValueDisplay from "../../../components/ValueDisplay/ValueDisplay";
import ValueDisplayGroup from "../../../components/ValueDisplay/ValueDisplayGroup";
import { useOpenDiscount } from "../../../app/shell/discounts";
import { useOpenLaborRate } from "../../../app/shell/laborRates";
import { useOpenOtherCharge } from "../../../app/shell/otherCharges";
import { useOpenProduct } from "../../../app/shell/products";
import { JobChargeLines, seedNewDiscount, seedNewOtherCharge, seedNewProduct, useOptionalAppStore } from "../../../app/store/AppStore";
import {
  chargesOf,
  COMPANY,
  DISCOUNT_ITEMS,
  DISCOUNT_SUBTYPES,
  discountsOf,
  editingLocksOf,
  inventoryLocationOf,
  LABOR_ITEMS,
  LABOR_SUBTYPES,
  OTHER_ITEMS,
  OTHER_SUBTYPES,
  PRODUCT_ITEMS,
  PRODUCT_SUBTYPES,
  QUICKBOOKS_ACCOUNTS,
  QUICKBOOKS_ASSET_ACCOUNTS,
  QUICKBOOKS_COGS_ACCOUNTS,
} from "../../../data/db";
import type { Charge, ChargeItem, Job, LaborItem, LaborLine, ProductItem } from "../../../data/db";
import { canClassifySubtypes, canViewJobFinancials, clientOfJob, hasPermission, laborOverridesOf } from "../../../data/db";
import type { User } from "../../../data/users";
import { usersById } from "../../../data/users";
import { Breakpoint } from "../../../hooks/useIsDesktop";
import { joinWithSeparator } from "../../../utils/textSeparator";
import NewDiscountForm from "../../Discount/NewDiscountForm/NewDiscountForm";
import DiscountSelectList from "../../Discount/DiscountSelectList/DiscountSelectList";
import DiscountPanel from "../../Discount/SidePanel/DiscountPanel";
import LaborRatePanel from "../../LaborRatePanel/LaborRatePanel";
import LaborRateSelectList from "../../LaborRateSelectList/LaborRateSelectList";
import NewOtherChargeForm from "../../OtherCharge/NewOtherChargeForm/NewOtherChargeForm";
import OtherChargeSelectList from "../../OtherCharge/OtherChargeSelectList/OtherChargeSelectList";
import OtherChargePanel from "../../OtherCharge/SidePanel/OtherChargePanel";
import { LOCATION_TYPE_ICON, locationTitle } from "../../Product/NewProductForm/InventoryLevelsField";
import { diffChargeLine, equipmentNamer, useChargeLog } from "./chargeLogs";
import NewProductForm from "../../Product/NewProductForm/NewProductForm";
import ProductSelectList from "../../Product/ProductSelectList/ProductSelectList";
import ProductPanel from "../../Product/SidePanel/ProductPanel";
import { useAnchoredMenu } from "../../shared/anchoredMenu";
import { pricebookPermissions } from "../../shared/pricebookPermissions";

import { LineEquipment, LineEquipmentProvider, useLineEquipment } from "./lineEquipment";
import { noop } from "../shared";

import {
  AttributionRows,
  discountAmount,
  formatAmount,
  laborAmount,
  laborPriceDetails,
  negative,
  otherAmount,
  productAmount,
  serviceDates,
  subtypeName,
} from "./lineDisplay";
import DiscountLineForm from "./LineForms/DiscountLineForm";
import LaborLineForm from "./LineForms/LaborLineForm";
import { customLaborTemplate } from "./LineForms/laborFields";
import OtherLineForm from "./LineForms/OtherLineForm";
import ProductLineForm from "./LineForms/ProductLineForm";
import ProfitabilityModule from "./ProfitabilityModule";
import SubtotalModule from "./SubtotalModule";

import styles from "./ChargesSegment.module.scss";
import { pricebookNames } from "../../shared/pricebookNames";

// ---------------------------------------------------------------------------
// THE JOB DETAILS "CHARGES" SEGMENT (Summary → Charges) — Figma "Job Details"
// Page — Next Update, 29380-42876 (Daniel's handoff, 2026-11-13). Based on
// Concept 2, with his adjustments:
//
//   - one DisplayModule per charge type: Counter + the type's total in the
//     header ("$0.00" in the placeholder color when empty), a "Re-order"
//     IconButton (2+ lines only) and a plus;
//   - every line is an accordion ListItem, collapsed by default, with a ⋯
//     context menu (Edit, View pricebook item, Delete — 2026-11-16); open, it
//     shows the Edit Button (filling), then its details 12px below;
//   - "Re-order" switches the module to re-order mode: the rows turn into
//     draggable, non-clickable rows (no Delete since 2026-11-14), and a "Done"
//     Button replaces the header's buttons. ONE module at a time, and entering
//     it collapses the open rows (Daniel);
//   - "View pricebook item" opens the line's pricebook item in its side panel
//     — labor rate, product, other charge or discount (2026-11-23). In the
//     demo app it is the app's own panel, so an edit there shows everywhere;
//     in a story of its own, a panel this segment renders;
//   - every amount shows 2 to 3 decimals (`formatAmount`, Daniel);
//   - a line SOMEONE ELSE is editing is locked, in every module (Figma
//     "Shared Behavior", 29733-54808, 2026-11-16): their live avatar before
//     the ⋯, no Edit in the body, only "View pricebook item" in the menu.
//     The demo's locks live in the database (`editingLocksOf`).
//
// The lines are SAVED in the app store (in memory, like every demo edit), so
// leaving the job and coming back keeps them. In a story outside the demo app
// they are kept locally. The concepts keep their own frozen copy of all this
// in ../ChargesModule — the two never follow each other.
// ---------------------------------------------------------------------------

type Kind = "labor" | "product" | "other" | "discount";

/** Which list in `JobChargeLines` holds a kind. */
const LIST_OF: Record<Kind, keyof JobChargeLines> = { labor: "labor", product: "products", other: "other", discount: "discounts" };

/** The job's lines as the database derives them (db/jobCharges). */
function seedLines(job: Job): JobChargeLines {
  const groups = chargesOf(job);
  const itemsOf = (key: string) => groups.find((group) => group.key === key)?.items ?? [];
  return {
    labor: itemsOf("labor").filter((charge) => charge.labor != null),
    products: itemsOf("products").filter((charge) => charge.product != null),
    other: itemsOf("other").filter((charge) => charge.other != null),
    discounts: discountsOf(job).filter((charge) => charge.discount != null),
  };
}

/** The saved lines (the app store) — or local ones, in a story of its own. */
function useSavedLines(job: Job, initial?: JobChargeLines): [JobChargeLines, (update: (lines: JobChargeLines) => JobChargeLines) => void] {
  const store = useOptionalAppStore();
  const seed = useMemo(() => initial ?? seedLines(job), [job, initial]);
  const [local, setLocal] = useState(seed);
  if (store == null) return [local, setLocal];
  const lines = store.chargeLines[job.id] ?? seed;
  return [lines, (update) => store.setChargeLines(job.id, update(lines))];
}

let nextLineId = 0;
/** A new line a form hands back. */
const newCharge = (title: string, line: Partial<Charge>): Charge => ({
  id: `new-${++nextLineId}`,
  title,
  caption: "",
  total: "",
  unit: "",
  ...line,
});

// ---- one line ------------------------------------------------------------------

interface LineRowProps {
  title: string;
  caption?: string;
  avatar: ReactNode;
  right: ReactNode;
  /** The open row's details. */
  details: ReactNode;
  /** Re-order mode: a draggable, non-clickable row. */
  reorder: boolean;
  /** Injected by ItemGroup on the lifted drag copy — passed on to the ListItem. */
  isDragging?: boolean;
  /** Unset → no Edit (a line whose pricebook item cannot be found has no form to open). */
  onEdit?: () => void;
  onDelete: () => void;
  /** Opens the pricebook item. Unset → "View pricebook item" is inactive. */
  onPricebook?: () => void;
  /** Read-only job (see `ChargesSegmentProps.readOnly`): no Edit, no Delete. */
  readOnly: boolean;
  /** A Finalized job and "Jobs Edit" = Full: Edit comes back (a narrowed form), Delete does not. */
  finalizedEdit?: boolean;
  /** Shown first in the open body, above Edit — the Review rate's AlertBanner. */
  banner?: ReactNode;
  /** Drawer (mobile) or anchored card (desktop) for the context menu. */
  mobile: boolean;
  /** Another user is editing this line — it is locked for the viewer. */
  editingBy?: User;
}

/**
 * One line (Figma 29380-42961 / -43262 / -43445 / -43604, 2026-11-16): the
 * row's right slot holds a ⋯ IconButton whose Menu has Edit, View pricebook
 * item and Delete; the open body has only the Edit Button, then the details.
 */
function LineRow(props: LineRowProps) {
  const { title, caption, avatar, right, isDragging } = props;
  if (props.reorder) {
    // No Delete here any more (Daniel, 2026-11-14) — a line is deleted from
    // its menu, outside re-order mode.
    const variant = caption != null ? ("titleCaption" as const) : ("title" as const);
    return <ListItem variant={variant} title={title} caption={caption} avatar={avatar} right={right} isDraggable isDragging={isDragging} />;
  }
  return <MenuLineRow {...props} />;
}

/** A line outside re-order mode — its own component, as it owns the menu's state. */
function MenuLineRow({ title, caption, avatar, right, details, banner, onEdit, onDelete, onPricebook, readOnly, finalizedEdit = false, mobile, editingBy }: LineRowProps) {
  const menu = useAnchoredMenu(!mobile);
  // Someone else editing the line locks it (Figma "Locked", 29733-54353): no
  // Edit in the body, and the menu keeps only "View pricebook item".
  // Read-only (Figma "Read-Only", 31455-14175): only "View pricebook item" —
  // except a Finalized job with "Jobs Edit" = Full, which keeps Edit (point 4).
  const canEdit = onEdit != null && (!readOnly || finalizedEdit) && editingBy == null;
  const canDelete = !readOnly && editingBy == null;
  // "View pricebook item" needs Pricebook View = Full (2026-12-15). With
  // nothing left in the menu, the ⋯ button goes too.
  const canViewPricebook = hasPermission("pricebook", "view", "full");
  const hasMenu = canEdit || canDelete || canViewPricebook;
  const item = (label: string, icon: string, onClick: (() => void) | undefined, danger = false) => {
    const shared = {
      label,
      slotLeft: <Icon icon={icon} container="square" />,
      disabled: onClick == null,
      onClick: () => {
        menu.close();
        onClick?.();
      },
    };
    return danger ? <MenuItem {...shared} danger /> : <MenuItem {...shared} />;
  };
  const menuBody = (
    <>
      <MenuItemGroup>
        {canEdit && item("Edit", "pen", onEdit)}
        {canViewPricebook && item("View pricebook item", "arrow-up-right", onPricebook)}
      </MenuItemGroup>
      {canDelete && <MenuItemGroup>{item("Delete", "trash-can", onDelete, true)}</MenuItemGroup>}
    </>
  );
  const menuButton = hasMenu && (
    <IconButton
      icon="ellipsis"
      variant="ghost"
      size="md"
      aria-label={`${title} actions`}
      isPressed={menu.open}
      noDebounce
      onClick={menu.onActions}
    />
  );
  return (
    <>
      <ListItem
        variant={caption != null ? "titleCaption" : "title"}
        title={title}
        caption={caption}
        avatar={avatar}
        right={right}
        slotRight={
          editingBy == null ? (
            menuButton
          ) : (
            <>
              {/* The editor's live avatar, before the menu; hover names them (Figma 29733-54750). */}
              <HoverTooltip text={`${editingBy.firstName} ${editingBy.lastName.charAt(0)}. is editing...`}>
                <AvatarLive size="lg" content="image" color="amber" imageSrc={editingBy.avatar} />
              </HoverTooltip>
              {menuButton}
            </>
          )
        }
        isAccordion
      >
        <div className={styles.menuLineBody}>
          {banner}
          {canEdit && (
            <Button size="lg" variant="subtle" leftIcon="pen" isFullWidth onClick={onEdit}>
              Edit
            </Button>
          )}
          {details}
        </div>
      </ListItem>
      {/* Mobile: the drawer is titled with the line's name (Figma annotation). */}
      {mobile ? (
        <Menu open={menu.open} onClose={menu.close} title={title} breakpoint="mobile">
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
    </>
  );
}

// ---- one type module -----------------------------------------------------------

interface TypeModuleProps {
  title: string;
  /** The plus's tooltip — "Add labor rate", "Add product"… */
  addLabel: string;
  empty: string;
  count: number;
  total: number;
  rows: ReactNode[];
  reorder: boolean;
  readOnly: boolean;
  onAdd: () => void;
  onStartReorder: () => void;
  onDone: () => void;
  onReorder: (from: number, to: number) => void;
}

function TypeModule({ title, addLabel, empty, count, total, rows, reorder, readOnly, onAdd, onStartReorder, onDone, onReorder }: TypeModuleProps) {
  // The type's total is money — hidden without "View financials".
  const financials = canViewJobFinancials();
  const slotRight = readOnly ? undefined : reorder ? (
    <Button size="md" variant="ghost" onClick={onDone}>
      Done
    </Button>
  ) : (
    <>
      {/* "Only shown if there are more than 1 line-item on the list." */}
      {count > 1 && (
        <HoverTooltip text="Re-order">
          <IconButton icon="arrow-up-arrow-down" variant="ghost" size="md" aria-label="Re-order" onClick={onStartReorder} />
        </HoverTooltip>
      )}
      <HoverTooltip text={addLabel}>
        <IconButton icon="plus" variant="ghost" size="md" aria-label={addLabel} onClick={onAdd} />
      </HoverTooltip>
    </>
  );
  return (
    <DisplayModule
      title={title}
      titleSlotRight={count > 0 ? <Counter value={count} /> : undefined}
      textRight={
        financials ? <ItemTextBlock align="right" variant="title" title={formatAmount(total)} titleColor={count === 0 ? "placeholder" : undefined} /> : undefined
      }
      slotRight={slotRight}
      bodyPadded={false}
      content={
        count === 0 ? (
          <EmptyState caption={empty} />
        ) : (
          <ItemGroup className={styles.lineGroup} onReorder={reorder ? onReorder : undefined}>
            {rows}
          </ItemGroup>
        )
      }
    />
  );
}

// ---- the segment ---------------------------------------------------------------

/** Which line form is open — the pricebook item and, on an edit, the line. */
type LineForm =
  // `custom`: the custom labor line form ("Add custom labor rate"). On an
  // edit, a line whose rate is still in Review opens it again, like production.
  | { kind: "labor"; item: LaborItem; chargeId?: string; custom?: boolean }
  | { kind: "product"; item: ProductItem; chargeId?: string }
  | { kind: "other"; item: ChargeItem; chargeId?: string }
  | { kind: "discount"; item: ChargeItem; chargeId?: string };

/** The pricebook item a line's "View pricebook item" opens. */
type PricebookPanel =
  | { kind: "labor"; item: LaborItem }
  | { kind: "product"; item: ProductItem }
  | { kind: "other"; item: ChargeItem }
  | { kind: "discount"; item: ChargeItem };

/** What the Delete prompt and toast call a line. */
const NOUN: Record<Kind, string> = { labor: "labor rate", product: "product", other: "charge", discount: "discount" };

export interface ChargesSegmentProps {
  /** The job the charges belong to — its date, equipment and assignees. */
  job: Job;
  /** Mobile: lists, forms and prompts are drawers. */
  mobile?: boolean;
  /**
   * Read-only (Figma "Read-Only", 31455-14175): "Jobs Edit" None, a job that
   * is not Active / Paused / On hold / Completed (a started Scheduled job
   * counts as editable), a Cancelled or a Finalized job. No plus, no
   * re-order, no Edit or Delete; the menu keeps "View pricebook item". The
   * caller decides it.
   */
  readOnly?: boolean;
  /**
   * A Finalized job seen by a "Jobs Edit" = Full user (2026-12-25): on top of
   * `readOnly`, each line keeps Edit, and its form changes only Subtype,
   * Equipment / Technician attribution and Description. Every save is logged.
   */
  finalizedEdit?: boolean;
  /** The pricebook rates the Labor rates plus lists (the app's store). Default the database's. */
  laborRates?: LaborItem[];
  /**
   * UNUSED since 2026-12-24: the Labor rates list's footer now opens the
   * custom labor line form, and the list cannot create a pricebook labor rate
   * (Daniel). Kept so the callers still compile.
   */
  onAddLaborRate?: () => void;
  /**
   * DRAFT mode (2026-11-14, the "Hold job" Detailed flow's Charges step): the
   * caller holds the lines and receives every change, instead of the saved
   * lines changing at once — so cancelling the flow drops the edits. Unset =
   * the saved lines (the Charges tab).
   */
  lines?: JobChargeLines;
  onLinesChange?: (lines: JobChargeLines) => void;
  /** The Profitability module under the Subtotal. Default true; the Hold flow's step hides it (Daniel). */
  showProfitability?: boolean;
  /**
   * Lines another user is editing right now: line id → that user's id
   * (`src/data/users`). Each one is LOCKED for the viewer, in every module
   * (Figma "Shared Behavior" → "Locked Editing", 29733-56399): the editor's
   * live avatar sits before the ⋯, the body has no Edit, and the menu has
   * only "View pricebook item". Default: the job's locks in the database
   * (`editingLocksOf`).
   */
  editingLocks?: Record<string, number>;
  /**
   * The job's LIVE equipment and how to add a piece to it (Job Details). The
   * forms' "Equipment attribution" lists it, with an "Add equipment" action
   * when `onCreate` is set. Unset → the job's equipment in the database, no
   * action. See ./lineEquipment.
   */
  lineEquipment?: LineEquipment;
  /**
   * The lines the segment STARTS with, in place of the ones the database
   * derives for the job — a user-testing build sets its own (see
   * prototypes/JobDetailsLineItems). Unset = the database's lines.
   */
  initialLines?: JobChargeLines;
}

/**
 * A "Charges only" user-testing build (prototypes/JobDetailsLineItems): the
 * Job Details page opens on Summary → Charges with these lines and locks, and
 * the page cannot leave it.
 */
export interface ChargesTestSetup {
  lines: JobChargeLines;
  /** Line id → the id of the user editing it (see `editingLocks`). */
  editingLocks: Record<string, number>;
}

/** A job's charge lines as the Charges segment starts them — saved, else derived. Exported for draft callers. */
export function useJobChargeLines(job: Job): JobChargeLines {
  return useSavedLines(job)[0];
}

export default function ChargesSegment({
  job,
  mobile = false,
  readOnly = false,
  finalizedEdit = false,
  laborRates = LABOR_ITEMS,
  onAddLaborRate = noop,
  lines: draftLines,
  onLinesChange,
  showProfitability = true,
  editingLocks = editingLocksOf(job),
  lineEquipment,
  initialLines,
}: ChargesSegmentProps) {
  const segment = (
    <ChargesSegmentBody
      job={job}
      initialLines={initialLines}
      mobile={mobile}
      readOnly={readOnly}
      finalizedEdit={readOnly && finalizedEdit}
      laborRates={laborRates}
      onAddLaborRate={onAddLaborRate}
      lines={draftLines}
      onLinesChange={onLinesChange}
      showProfitability={showProfitability}
      editingLocks={editingLocks}
    />
  );
  return lineEquipment != null ? <LineEquipmentProvider value={lineEquipment}>{segment}</LineEquipmentProvider> : segment;
}

function ChargesSegmentBody({
  job,
  mobile,
  readOnly,
  finalizedEdit,
  laborRates,
  onAddLaborRate,
  lines: draftLines,
  onLinesChange,
  showProfitability,
  editingLocks,
  initialLines,
}: Required<Pick<ChargesSegmentProps, "job" | "mobile" | "readOnly" | "finalizedEdit" | "laborRates" | "onAddLaborRate" | "showProfitability" | "editingLocks">> &
  Pick<ChargesSegmentProps, "lines" | "onLinesChange" | "initialLines">) {
  const saved = useSavedLines(job, initialLines);
  const [lines, setLines]: [JobChargeLines, (update: (lines: JobChargeLines) => JobChargeLines) => void] =
    draftLines != null ? [draftLines, (update) => onLinesChange?.(update(draftLines))] : saved;
  const breakpoint: Breakpoint = mobile ? "mobile" : "desktop";

  // ONE module in re-order mode at a time (Daniel, 2026-11-13).
  const [reorderKind, setReorderKind] = useState<Kind | null>(null);

  const [listOpen, setListOpen] = useState<Kind | null>(null);
  const [form, setForm] = useState<LineForm | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const openForm = (next: LineForm) => {
    setForm(next);
    setFormOpen(true);
  };

  // "Add charge" in the Other charges list opens the "New other charge" form
  // (2026-11-23). A charge made here is saved to the pricebook — the app store,
  // or this segment's own list in a story — and its line form opens next, as
  // if it had been picked from the list. No side panel: a job is not the
  // pricebook (the form's `onOpenCreated` rule).
  const store = useOptionalAppStore();
  const [addingCharge, setAddingCharge] = useState(false);
  const [localCharges, setLocalCharges] = useState<ChargeItem[]>([]);
  const otherCharges = store?.otherCharges ?? [...OTHER_ITEMS, ...localCharges];
  // A ref, not state: the form calls onCreated and onOpenCreated in one go.
  const createdCharge = useRef<ChargeItem | null>(null);

  // The same for "Add product" in the Products list.
  const [addingProduct, setAddingProduct] = useState(false);
  const [localProducts, setLocalProducts] = useState<ProductItem[]>([]);
  const products = store?.products ?? [...PRODUCT_ITEMS, ...localProducts];
  const createdProduct = useRef<ProductItem | null>(null);

  // The same for "Add discount" in the Discounts list.
  const [addingDiscount, setAddingDiscount] = useState(false);
  const [localDiscounts, setLocalDiscounts] = useState<ChargeItem[]>([]);
  const discounts = store?.discounts ?? [...DISCOUNT_ITEMS, ...localDiscounts];
  const createdDiscount = useRef<ChargeItem | null>(null);

  // The CUSTOM labor line (2026-12-24): its save links the line to the labor
  // rate with the same name — active, inactive or Review, case ignored; other
  // types do not count — or mints a Review rate (production
  // `get_or_create_pricebook_item`). The app store, or this segment's own
  // list in a story.
  const [localLaborRates, setLocalLaborRates] = useState<LaborItem[]>([]);
  const laborList = store?.laborRates ?? [...laborRates, ...localLaborRates];
  const canCreatePricebook = hasPermission("pricebook", "create", "restricted");
  const saveCustomLabor = (line: LaborLine, name: string) => {
    const key = name.trim().toLowerCase();
    const match = laborList.find((rate) => rate.name.trim().toLowerCase() === key);
    let rateId = match?.id;
    if (match == null) {
      const strategy = line.priceStrategy === "fixedMarkup" ? "fixed" : line.priceStrategy === "percentMarkup" ? "percent" : "manual";
      const input = {
        name: name.trim(),
        subtypeId: line.subtypeId ?? undefined,
        unitType: line.type,
        cost: line.cost ?? 0,
        priceStrategy: strategy,
        rate: line.price,
        fixedMarkup: line.fixedMarkup,
        percentMarkup: line.percentMarkup,
        isTaxable: COMPANY.pricebookDefaultTaxableLabor,
        labels: [],
        description: line.description,
        notes: "",
        review: true,
      } as const;
      let created: LaborItem | undefined;
      if (store != null) {
        rateId = store.createLaborRate({ ...input, labels: [] });
      } else {
        created = {
          ...customLaborTemplate(),
          id: `labor-custom-${Date.now()}`,
          name: input.name,
          subtypeId: line.subtypeId,
          unitType: line.type === "hourly" ? "hourly" : "flatRate",
          cost: input.cost,
          rate: input.rate,
          priceStrategy: strategy,
          priceAdjustmentAmount: line.fixedMarkup,
          priceAdjustmentPercent: line.percentMarkup,
          description: line.description,
          createdAt: new Date().toISOString(),
          lastModifiedAt: new Date().toISOString(),
          needsSyncing: true,
        };
        rateId = created.id;
        setLocalLaborRates((previous) => [...previous, created!]);
      }
      // A matching name adds nothing to the pricebook, so it shows no toast.
      const newId = rateId;
      toast({
        type: "success",
        variant: "detailed",
        title: "Labor rate added to the pricebook and needs review",
        caption: input.name,
        cta: {
          children: "Review",
          onClick: () => (store != null ? openLaborRate(newId!) : created != null && setLocalPanel({ kind: "labor", item: created })),
        },
      });
    }
    // A new pricebook rate already showed its own toast; a matching name shows the line's.
    commit("labor", name.trim(), { labor: line, laborRateId: rateId, title: name.trim() }, match == null);
  };

  // The three forms' duplicate-name check: the whole pricebook, any type.
  const takenNames = pricebookNames({
    laborRates: store?.laborRates,
    products,
    otherCharges,
    discounts,
    taxRates: store?.taxRates,
  });

  // "View pricebook item": the app's panel for the item's type, or — in a
  // story outside the app — a panel rendered right here.
  const openLaborRate = useOpenLaborRate();
  const openProduct = useOpenProduct();
  const openOtherCharge = useOpenOtherCharge();
  const openDiscount = useOpenDiscount();
  const [localPanel, setLocalPanel] = useState<PricebookPanel | null>(null);
  const viewPricebook = (panel: PricebookPanel) => {
    if (store == null) {
      setLocalPanel(panel);
    } else if (panel.kind === "labor") {
      openLaborRate(panel.item.id);
    } else if (panel.kind === "product") {
      openProduct(panel.item.id);
    } else if (panel.kind === "other") {
      openOtherCharge(panel.item.id);
    } else {
      openDiscount(panel.item.id);
    }
  };

  const setList = (kind: Kind, update: (list: Charge[]) => Charge[]) =>
    setLines((current) => ({ ...current, [LIST_OF[kind]]: update(current[LIST_OF[kind]]) }));

  // The activity log (Figma 30697-33457 / 35987 / 36034 / 36081): every add,
  // edit and delete, through the job page's writer.
  const log = useChargeLog();
  const lineEquipment = useLineEquipment(job);
  // The location's pool: a line can name a piece that joins the job only as it saves.
  const nameEquipment = equipmentNamer(lineEquipment.locationEquipment);

  /**
   * "Add" puts a new line at the end; "Save" puts the edited one back in its place.
   * `quiet`: the caller already showed a toast (a custom labor rate that went to the pricebook).
   */
  const commit = (kind: Kind, title: string, patch: Partial<Charge>, quiet = false) => {
    const before = form?.chargeId == null ? undefined : lines[LIST_OF[kind]].find((charge) => charge.id === form.chargeId);
    setList(kind, (list) =>
      form?.chargeId == null ? [...list, newCharge(title, patch)] : list.map((charge) => (charge.id === form.chargeId ? { ...charge, ...patch } : charge)),
    );
    if (before == null) {
      log({ action: "added", kind, name: title });
    } else {
      const changes = diffChargeLine(kind, before, { ...before, ...patch }, nameEquipment);
      if (changes.length > 0) log({ action: "updated", kind, name: before.title, changes });
    }
    // Figma Pricebook "Add Labor Rate" / "Update Labor Rate" toasts (3530-5189 /
    // 3530-5279). Only labor rates have them so far.
    if (kind === "labor" && !quiet) {
      toast({ type: "success", variant: "detailed", title: before == null ? "Labor rate added" : "Labor rate updated", caption: patch.title ?? before?.title ?? title });
    }
    // Open equipment attribution: the line's piece joins the job as the line
    // saves (production `_get_line_item_equipment_to_attach`), with the job's
    // own "equipment added" log after the line's.
    lineEquipment.attach((patch.labor ?? patch.product ?? patch.other ?? patch.discount)?.equipmentId);
  };
  const editing = <T,>(list: Charge[], pick: (charge: Charge) => T | undefined) =>
    form?.chargeId == null ? null : (pick(list.find((charge) => charge.id === form.chargeId)!) ?? null);

  const reorderList = (kind: Kind) => (from: number, to: number) =>
    setList(kind, (list) => {
      const next = [...list];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });

  // Delete asks first. Kept after the answer, so the prompt closes with its text in place.
  const [deleting, setDeleting] = useState<{ kind: Kind; charge: Charge } | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const askDelete = (kind: Kind, charge: Charge) => () => {
    setDeleting({ kind, charge });
    setDeleteOpen(true);
  };
  const confirmDelete = () => {
    if (deleting == null) return;
    setDeleteOpen(false);
    const { kind, charge } = deleting;
    // Re-order mode has nothing left to order once one line remains.
    if (lines[LIST_OF[kind]].length <= 2 && reorderKind === kind) setReorderKind(null);
    setList(kind, (list) => list.filter((row) => row.id !== charge.id));
    log({ action: "removed", kind, name: charge.title });
    const noun = NOUN[kind];
    toast({ type: "success", variant: "detailed", title: `${noun.charAt(0).toUpperCase()}${noun.slice(1)} deleted`, caption: charge.title });
  };

  /** What every row of a kind shares. The row key carries the mode, so entering or leaving re-order mode remounts the rows — collapsed. */
  const rowKey = (kind: Kind, charge: Charge) => `${charge.id}-${reorderKind === kind ? "reorder" : "list"}`;
  const rowProps = (kind: Kind, charge: Charge) => ({
    title: charge.title,
    reorder: reorderKind === kind,
    readOnly,
    finalizedEdit,
    mobile,
    onDelete: askDelete(kind, charge),
    // Shared by every module: a line someone else is editing is locked.
    editingBy: editingLocks[charge.id] != null ? usersById.get(editingLocks[charge.id]) : undefined,
  });

  // ---- the rows, per type ----

  // "View financials" off (production `cannot_view_job_financials`): the rows
  // drop their amounts on the right and the Cost / Price / Discount / Amount
  // values in the details; Hours and Quantity stay (Daniel, 2026-12-23). The
  // right side keeps the quantity, like production's list: "2 hr" on an hourly
  // labor line, "× 3" on the others, nothing on a flat labor line.
  const financials = canViewJobFinancials();
  const quantityOnly = (text: string) => <ItemTextBlock align="right" variant="title" title={text} />;

  const laborRows = lines.labor.map((charge) => {
    const labor = charge.labor!;
    const hourly = labor.type === "hourly";
    const perHour = (n: number | null) => (n == null ? undefined : hourly ? `${formatAmount(n)}/hr` : formatAmount(n));
    const dates = serviceDates(labor);
    const rate = laborList.find((row) => row.id === charge.laborRateId) ?? LABOR_ITEMS.find((row) => row.id === charge.laborRateId);
    const priceDetails = laborPriceDetails(labor, rate, rate != null ? laborOverridesOf(clientOfJob(job).id, rate) : {}, financials);
    return (
      <LineRow
        key={rowKey("labor", charge)}
        {...rowProps("labor", charge)}
        caption={dates.text}
        avatar={<AvatarLaborRate size="xl" />}
        // Hourly: the Amount over "Price × Hours". Flat: the Price alone.
        right={
          !financials ? (
            hourly ? quantityOnly(`${labor.hours} hr`) : undefined
          ) : hourly ? (
            <ItemTextBlock align="right" variant="titleCaption" title={formatAmount(laborAmount(labor))} caption={`${perHour(labor.price)} × ${labor.hours} hr`} />
          ) : (
            <ItemTextBlock align="right" variant="title" title={formatAmount(labor.price)} />
          )
        }
        // A rate in Review — or a line with no pricebook rate at all — opens the
        // custom labor rate form (Figma "Custom / Review" Edit, 2026-12-25).
        onEdit={() =>
          openForm(
            rate != null
              ? { kind: "labor", item: rate, chargeId: charge.id, custom: rate.status === "review" }
              : { kind: "labor", item: customLaborTemplate(), chargeId: charge.id, custom: true },
          )
        }
        onPricebook={rate != null ? () => viewPricebook({ kind: "labor", item: rate }) : undefined}
        // A rate in Review — a custom labor rate added from a job (Figma "Custom / Review").
        banner={
          rate?.status === "review" ? (
            <AlertBanner type="card" orientation="vertical" status="info">
              This labor rate needs review. An admin checks it in the pricebook.
            </AlertBanner>
          ) : undefined
        }
        // The order of Figma "Hourly" / "Price Details" (29380-42962, 2026-12-25):
        // Subtype, the work, then the price in the order it is calculated, then the rest.
        details={
          <ValueDisplayGroup>
            {/* Subtype first, like the form (Daniel, 2026-12-25 — production keeps it at the top).
                The demo company has subtypes enabled, so the row always shows. */}
            <ValueDisplay label="Subtype" value={subtypeName(LABOR_SUBTYPES, labor.subtypeId)} />
            <ValueDisplay label={dates.plural ? "Service dates" : "Service date"} value={dates.text} />
            <ValueDisplay label="Type" value={hourly ? "Hourly" : "Flat"} />
            {hourly && <ValueDisplay label="Hours" value={`${labor.hours} hr`} />}
            {financials && <ValueDisplay label="Cost" value={perHour(labor.cost)} />}
            {priceDetails.strategy}
            {priceDetails.override}
            {priceDetails.modifiers}
            {financials && <ValueDisplay label="Price" value={perHour(labor.price)} />}
            {financials && hourly && <ValueDisplay label="Amount" value={formatAmount(laborAmount(labor))} />}
            <AttributionRows job={job} equipmentId={labor.equipmentId} technicianId={labor.technicianId} />
            <ValueDisplay label="Description" orientation="vertical" value={labor.description} lineLimit={4} />
          </ValueDisplayGroup>
        }
      />
    );
  });

  const productRows = lines.products.map((charge) => {
    const product = charge.product!;
    const item = products.find((row) => row.id === charge.productId);
    const location = inventoryLocationOf(product.inventoryLocationId);
    return (
      <LineRow
        key={rowKey("product", charge)}
        {...rowProps("product", charge)}
        // "No Manufacturer" / "No Part #" for a missing part, like the Products list.
        caption={joinWithSeparator(product.manufacturer || "No Manufacturer", product.partNumber || "No Part #")}
        // The product's photo when it has one, like the Products list, else the icon.
        avatar={item?.imageUrl != null ? <AvatarProduct size="xl" content="image" imageSrc={item.imageUrl} /> : <AvatarProduct size="xl" />}
        right={
          financials ? (
            <ItemTextBlock align="right" variant="titleCaption" title={formatAmount(productAmount(product))} caption={`${formatAmount(product.price)} × ${product.quantity}`} />
          ) : (
            quantityOnly(`× ${product.quantity}`)
          )
        }
        onEdit={item != null ? () => openForm({ kind: "product", item, chargeId: charge.id }) : undefined}
        onPricebook={item != null ? () => viewPricebook({ kind: "product", item }) : undefined}
        details={
          <ValueDisplayGroup>
            <ValueDisplay label="Manufacturer" value={product.manufacturer} />
            <ValueDisplay label="Part #" value={product.partNumber} />
            <ValueDisplay label="Subtype" value={subtypeName(PRODUCT_SUBTYPES, product.subtypeId)} />
            {/* "Only shown if a product is marked Inventory." */}
            {location != null && (
              <ValueDisplay label="Inventory" value={locationTitle(location)} slotLeft={<Icon icon={LOCATION_TYPE_ICON[location.type]} size={14} />} />
            )}
            {financials && <ValueDisplay label="Cost" value={formatAmount(product.cost)} />}
            {financials && <ValueDisplay label="Price" value={formatAmount(product.price)} />}
            <ValueDisplay label="Quantity" value={String(product.quantity)} />
            {financials && <ValueDisplay label="Amount" value={formatAmount(productAmount(product))} />}
            <AttributionRows job={job} equipmentId={product.equipmentId} technicianId={product.technicianId} />
            <ValueDisplay label="Description" orientation="vertical" value={product.description} lineLimit={4} />
          </ValueDisplayGroup>
        }
      />
    );
  });

  const otherRows = lines.other.map((charge) => {
    const other = charge.other!;
    const item = otherCharges.find((row) => row.id === charge.otherChargeId);
    return (
      <LineRow
        key={rowKey("other", charge)}
        {...rowProps("other", charge)}
        avatar={<AvatarOther size="xl" />}
        right={
          financials ? (
            <ItemTextBlock align="right" variant="titleCaption" title={formatAmount(otherAmount(other))} caption={`${formatAmount(other.price)} × ${other.quantity}`} />
          ) : (
            quantityOnly(`× ${other.quantity}`)
          )
        }
        onEdit={item != null ? () => openForm({ kind: "other", item, chargeId: charge.id }) : undefined}
        onPricebook={item != null ? () => viewPricebook({ kind: "other", item }) : undefined}
        details={
          <ValueDisplayGroup>
            <ValueDisplay label="Subtype" value={subtypeName(OTHER_SUBTYPES, other.subtypeId)} />
            {financials && <ValueDisplay label="Cost" value={formatAmount(other.cost)} />}
            {financials && <ValueDisplay label="Price" value={formatAmount(other.price)} />}
            <ValueDisplay label="Quantity" value={String(other.quantity)} />
            {financials && <ValueDisplay label="Amount" value={formatAmount(otherAmount(other))} />}
            <AttributionRows job={job} equipmentId={other.equipmentId} technicianId={other.technicianId} />
            <ValueDisplay label="Description" orientation="vertical" value={other.description} lineLimit={4} />
          </ValueDisplayGroup>
        }
      />
    );
  });

  const discountRows = lines.discounts.map((charge) => {
    const discount = charge.discount!;
    const item = discounts.find((row) => row.id === charge.discountId);
    return (
      <LineRow
        key={rowKey("discount", charge)}
        {...rowProps("discount", charge)}
        avatar={<AvatarDiscount size="xl" />}
        right={
          financials ? (
            <ItemTextBlock
              align="right"
              variant="titleCaption"
              title={formatAmount(discountAmount(discount))}
              // The node draws the unit WITHOUT a minus ("$150.00 × 1") under "−$150.00".
              caption={`${formatAmount(discount.discount)} × ${discount.quantity}`}
            />
          ) : (
            quantityOnly(`× ${discount.quantity}`)
          )
        }
        onEdit={item != null ? () => openForm({ kind: "discount", item, chargeId: charge.id }) : undefined}
        onPricebook={item != null ? () => viewPricebook({ kind: "discount", item }) : undefined}
        details={
          <ValueDisplayGroup>
            <ValueDisplay label="Subtype" value={subtypeName(DISCOUNT_SUBTYPES, discount.subtypeId)} />
            {financials && <ValueDisplay label="Discount" value={formatAmount(negative(discount.discount))} />}
            <ValueDisplay label="Quantity" value={String(discount.quantity)} />
            {financials && <ValueDisplay label="Amount" value={formatAmount(discountAmount(discount))} />}
            <AttributionRows job={job} equipmentId={discount.equipmentId} technicianId={discount.technicianId} />
            <ValueDisplay label="Description" orientation="vertical" value={discount.description} lineLimit={4} />
          </ValueDisplayGroup>
        }
      />
    );
  });

  const totalOf = (list: Charge[], amount: (charge: Charge) => number) => list.reduce((acc, charge) => acc + amount(charge), 0);
  const laborTotal = totalOf(lines.labor, (charge) => laborAmount(charge.labor!));
  const productTotal = totalOf(lines.products, (charge) => productAmount(charge.product!));
  const otherTotal = totalOf(lines.other, (charge) => otherAmount(charge.other!));
  const discountTotal = totalOf(lines.discounts, (charge) => discountAmount(charge.discount!));

  const moduleProps = (kind: Kind, rows: ReactNode[], total: number) => ({
    count: rows.length,
    total,
    rows,
    readOnly,
    reorder: reorderKind === kind,
    onAdd: () => setListOpen(kind),
    onStartReorder: () => setReorderKind(kind),
    onDone: () => setReorderKind(null),
    onReorder: reorderList(kind),
  });

  return (
    // `data-charges-segment` marks the area a "Charges only" user test leaves usable.
    <div className={styles.stack} data-charges-segment>
      <TypeModule title="Labor rates" addLabel="Add labor rate" empty="No labor rates" {...moduleProps("labor", laborRows, laborTotal)} />
      <TypeModule title="Products" addLabel="Add product" empty="No products" {...moduleProps("product", productRows, productTotal)} />
      {/* "No charges", not "No other charges" (Daniel, 2026-11-13). */}
      <TypeModule title="Other charges" addLabel="Add charge" empty="No charges" {...moduleProps("other", otherRows, otherTotal)} />
      <TypeModule title="Discounts" addLabel="Add discount" empty="No discounts" {...moduleProps("discount", discountRows, discountTotal)} />
      {/* Discounts can take it below zero — allowed for now (Daniel, 2026-11-03). */}
      {/* Both hidden without "View financials" (production hides the job
          summary's Subtotal, Total cost and Profit breakdown). */}
      {financials && <SubtotalModule subtotal={laborTotal + productTotal + otherTotal + discountTotal} />}
      {/* Below the Subtotal; both stay (Daniel, 2026-11-14). */}
      {financials && showProfitability && <ProfitabilityModule lines={lines} mobile={mobile} />}

      {/* The four SelectLists. A pick opens the type's form with the item as the template. */}
      <LaborRateSelectList
        showPrices={financials}
        open={listOpen === "labor"}
        onClose={() => setListOpen(null)}
        rates={laborList}
        onSelect={(item) => openForm({ kind: "labor", item })}
        // "Only shown when "Pricebook Create" ≥ "Restricted"" — it opens the custom form.
        onAddCustom={canCreatePricebook ? () => openForm({ kind: "labor", item: customLaborTemplate(), custom: true }) : undefined}
        useTaxes={COMPANY.useTaxes}
        breakpoint={breakpoint}
      />
      <ProductSelectList
        showPrices={financials}
        open={listOpen === "product"}
        onClose={() => setListOpen(null)}
        products={products}
        onSelect={(item) => openForm({ kind: "product", item })}
        onAddProduct={() => setAddingProduct(true)}
        breakpoint={breakpoint}
      />
      <NewProductForm
        open={addingProduct}
        onClose={() => setAddingProduct(false)}
        subtypes={PRODUCT_SUBTYPES}
        requireSubtypes={COMPANY.requireSubtypes}
        cannotClassifySubtypes={!canClassifySubtypes()}
        useTaxes={COMPANY.useTaxes}
        defaultIsTaxable={COMPANY.pricebookDefaultTaxableProduct}
        inventory={
          COMPANY.featureInventoryEnabled
            ? { locations: COMPANY.inventoryLocations, defaultTrackInventory: COMPANY.defaultTrackInventory }
            : undefined
        }
        quickbooks={
          COMPANY.accountingIntegration === "quickbooksDesktop" && COMPANY.quickbooksLineItemScheme === "splitDetailed"
            ? {
                revenueAccounts: QUICKBOOKS_ACCOUNTS,
                cogsAccounts: QUICKBOOKS_COGS_ACCOUNTS,
                assetAccounts: QUICKBOOKS_ASSET_ACCOUNTS,
                defaultCogsAccountId: COMPANY.quickbooksDefaultCogsAccountId,
                defaultAssetAccountId: COMPANY.quickbooksDefaultAssetAccountId,
              }
            : undefined
        }
        existingNames={takenNames}
        onCreated={(input) => {
          const id = store?.createProduct(input) ?? `product-new-${Date.now().toString(36)}`;
          const created = seedNewProduct(input, id);
          if (store == null) setLocalProducts((current) => [...current, created]);
          createdProduct.current = created;
        }}
        // The new product goes straight onto the job: its line form opens.
        onOpenCreated={() => {
          if (createdProduct.current != null) openForm({ kind: "product", item: createdProduct.current });
        }}
        breakpoint={breakpoint}
      />
      <OtherChargeSelectList
        showPrices={financials}
        open={listOpen === "other"}
        onClose={() => setListOpen(null)}
        charges={otherCharges}
        onSelect={(item) => openForm({ kind: "other", item })}
        onAddCharge={() => setAddingCharge(true)}
        breakpoint={breakpoint}
      />
      <NewOtherChargeForm
        open={addingCharge}
        onClose={() => setAddingCharge(false)}
        subtypes={OTHER_SUBTYPES}
        requireSubtypes={COMPANY.requireSubtypes}
        cannotClassifySubtypes={!canClassifySubtypes()}
        useTaxes={COMPANY.useTaxes}
        defaultIsTaxable={COMPANY.pricebookDefaultTaxableOther}
        quickbooks={
          COMPANY.accountingIntegration === "quickbooksDesktop" && COMPANY.quickbooksLineItemScheme === "splitDetailed"
            ? { accounts: QUICKBOOKS_ACCOUNTS }
            : undefined
        }
        existingNames={takenNames}
        onCreated={(input) => {
          const id = store?.createOtherCharge(input) ?? `other-new-${Date.now().toString(36)}`;
          const created = seedNewOtherCharge(input, id);
          if (store == null) setLocalCharges((current) => [...current, created]);
          createdCharge.current = created;
        }}
        // The new charge goes straight onto the job: its line form opens.
        onOpenCreated={() => {
          if (createdCharge.current != null) openForm({ kind: "other", item: createdCharge.current });
        }}
        breakpoint={breakpoint}
      />
      <DiscountSelectList
        showPrices={financials}
        open={listOpen === "discount"}
        onClose={() => setListOpen(null)}
        discounts={discounts}
        onSelect={(item) => openForm({ kind: "discount", item })}
        onAddDiscount={() => setAddingDiscount(true)}
        breakpoint={breakpoint}
      />
      <NewDiscountForm
        open={addingDiscount}
        onClose={() => setAddingDiscount(false)}
        subtypes={DISCOUNT_SUBTYPES}
        requireSubtypes={COMPANY.requireSubtypes}
        cannotClassifySubtypes={!canClassifySubtypes()}
        quickbooks={
          COMPANY.accountingIntegration === "quickbooksDesktop" && COMPANY.quickbooksLineItemScheme === "splitDetailed"
            ? { accounts: QUICKBOOKS_ACCOUNTS }
            : undefined
        }
        existingNames={takenNames}
        onCreated={(input) => {
          const id = store?.createDiscount(input) ?? `disc-new-${Date.now().toString(36)}`;
          const created = seedNewDiscount(input, id);
          if (store == null) setLocalDiscounts((current) => [...current, created]);
          createdDiscount.current = created;
        }}
        // The new discount goes straight onto the job: its line form opens.
        onOpenCreated={() => {
          if (createdDiscount.current != null) openForm({ kind: "discount", item: createdDiscount.current });
        }}
        breakpoint={breakpoint}
      />

      {/* The four line forms: Cancel + "Add" ("Save" on an edit). */}
      {form?.kind === "labor" && (
        <LaborLineForm
          open={formOpen}
          finalized={finalizedEdit && form.chargeId != null}
          onClose={() => setFormOpen(false)}
          job={job}
          rate={form.item}
          line={editing(lines.labor, (charge) => charge.labor)}
          custom={form.custom}
          customName={form.chargeId == null ? undefined : lines.labor.find((charge) => charge.id === form.chargeId)?.title}
          onSubmit={(line, name) =>
            form.custom ? saveCustomLabor(line, name) : commit("labor", form.item.name, { labor: line, laborRateId: form.item.id })
          }
          onOpenRate={() => viewPricebook({ kind: "labor", item: form.item })}
          breakpoint={breakpoint}
        />
      )}
      {form?.kind === "product" && (
        <ProductLineForm
          open={formOpen}
          finalized={finalizedEdit && form.chargeId != null}
          onClose={() => setFormOpen(false)}
          job={job}
          product={form.item}
          line={editing(lines.products, (charge) => charge.product)}
          onSubmit={(line) => commit("product", form.item.name, { product: line, productId: form.item.id })}
          breakpoint={breakpoint}
        />
      )}
      {form?.kind === "other" && (
        <OtherLineForm
          open={formOpen}
          finalized={finalizedEdit && form.chargeId != null}
          onClose={() => setFormOpen(false)}
          job={job}
          charge={form.item}
          line={editing(lines.other, (charge) => charge.other)}
          onSubmit={(line) => commit("other", form.item.name, { other: line, otherChargeId: form.item.id })}
          breakpoint={breakpoint}
        />
      )}
      {form?.kind === "discount" && (
        <DiscountLineForm
          open={formOpen}
          finalized={finalizedEdit && form.chargeId != null}
          onClose={() => setFormOpen(false)}
          job={job}
          discount={form.item}
          line={editing(lines.discounts, (charge) => charge.discount)}
          onSubmit={(line) => commit("discount", form.item.name, { discount: line, discountId: form.item.id })}
          breakpoint={breakpoint}
        />
      )}

      {/* "Delete [type]?" — Figma 29387-53391 and its three siblings. */}
      {deleting != null && (
        <Prompt
          open={deleteOpen}
          title={`Delete ${NOUN[deleting.kind]}?`}
          body={`Are you sure you want to delete ${deleting.charge.title}?`}
          actionLabel="Delete"
          actionVariant="danger"
          actionIcon="trash-can"
          onAction={confirmDelete}
          onCancel={() => setDeleteOpen(false)}
          breakpoint={breakpoint}
        />
      )}

      {/* "View pricebook item", and "Click here" in a labor form's Cost help,
          in a story outside the demo app (the app opens its own panels). */}
      {localPanel?.kind === "labor" && (
        <LaborRatePanel
          open
          onClose={() => setLocalPanel(null)}
          rate={localPanel.item}
          permissions={pricebookPermissions()}
          requireSubtypes={COMPANY.requireSubtypes}
          useTaxes={COMPANY.useTaxes}
          breakpoint={breakpoint}
        />
      )}
      {localPanel?.kind === "product" && (
        <ProductPanel open onClose={() => setLocalPanel(null)} product={localPanel.item} permissions={pricebookPermissions()} requireSubtypes={COMPANY.requireSubtypes} useTaxes={COMPANY.useTaxes} breakpoint={breakpoint} />
      )}
      {localPanel?.kind === "other" && (
        <OtherChargePanel open onClose={() => setLocalPanel(null)} charge={localPanel.item} permissions={pricebookPermissions()} requireSubtypes={COMPANY.requireSubtypes} useTaxes={COMPANY.useTaxes} breakpoint={breakpoint} />
      )}
      {localPanel?.kind === "discount" && (
        <DiscountPanel open onClose={() => setLocalPanel(null)} discount={localPanel.item} permissions={pricebookPermissions()} requireSubtypes={COMPANY.requireSubtypes} breakpoint={breakpoint} />
      )}
    </div>
  );
}
