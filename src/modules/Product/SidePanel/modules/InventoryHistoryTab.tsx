import ActivityLog from "../../../../components/ActivityLog/ActivityLog";
import ActivityLogGroup from "../../../../components/ActivityLog/ActivityLogGroup";
import ActivityLogItem from "../../../../components/ActivityLog/ActivityLogItem";
import ActivityLogRemoved from "../../../../components/ActivityLog/ActivityLogRemoved";
import ActivityLogSubtle from "../../../../components/ActivityLog/ActivityLogSubtle";
import AvatarUser from "../../../../components/Avatar/AvatarUser";
import EmptyState from "../../../../components/EmptyState/EmptyState";
import { Icon } from "../../../../components/Icon/Icon";
import { inventoryLocationOf, StockChange, StockDocumentKind } from "../../../../data/db";
import { InventoryLocation } from "../../../../data/db/types";
import { usersById } from "../../../../data/users";
import { quantity } from "../../NewProductForm/productRules";

import styles from "./InventoryHistoryTab.module.scss";

// The "Inventory" tab's "History" segment (Figma 3392-45388, 2026-12-21): how
// the product's stock changed, newest first, grouped by month — the DS
// ActivityLog. One log = one quantity ("on hand" / "on order") at one location.
//
//   A document   "Quantity on hand decreased at [location]:
//                 6 → 5 (−1) via job JOB-1051" — the document's icon on the
//                 timeline. The id is a link that opens the document in a
//                 new tab, ONLY when the user can view it; a deleted or
//                 hidden document reads "via a job" (Figma "No ID").
//   A person     "Lorne Riddle increased quantity on order at …: 3 → 10 (+7)"
//                 — their avatar on the timeline. No person on record
//                 (a deleted user, a support import): "Someone" + the user icon.
// The verb follows the direction. Stocking a purchase order writes two logs
// at once (on order down, on hand up) — production's events, kept as they are.

/** What a document is called in the sentence, its timeline icon, and its demo page. */
const DOCUMENT: Record<StockDocumentKind, { noun: string; article: string; icon: string; route?: string }> = {
  job: { noun: "job", article: "a", icon: "wrench-simple", route: "jobs" },
  invoice: { noun: "invoice", article: "an", icon: "circle-dollar", route: "invoices" },
  // Figma names the glyph "shopping-basket"; the DS ships it as `basket-shopping`.
  purchaseOrder: { noun: "purchase order", article: "a", icon: "basket-shopping", route: "purchase-orders" },
  // The credit icon token — the same glyph as the invoice's (Daniel, 2026-12-21).
  creditNote: { noun: "credit note", article: "a", icon: "circle-dollar", route: "credit-notes" },
  // No vendor credit page in the demo app: the id only looks like a link.
  vendorCredit: { noun: "vendor credit", article: "a", icon: "file-invoice-dollar" },
};

const QUANTITY_NAME = { onHand: "on hand", onOrder: "on order" } as const;

const MONTH_LABEL = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" });

const signed = (delta: number) => (delta > 0 ? `+${quantity(delta)}` : quantity(delta));

/**
 * The location's name — no plate and no type icon (Daniel, 2026-12-21:
 * production keeps only the name and type the location had at the time).
 */
function LocationValue({ location }: { location: InventoryLocation | undefined }) {
  return <>{location?.name ?? "Unknown location"}</>;
}

/**
 * " via job JOB-1051" — "via" and the object type are the sentence's subtle
 * words, the id is strong and underlined (Figma 3408-20071, 2026-12-21). With
 * no id it reads " via a job": the article and the type are joined by a
 * no-break space, so a line never ends on "a".
 */
function DocumentPart({ kind, id, canView }: { kind: StockDocumentKind; id: string | null; canView: boolean }) {
  const meta = DOCUMENT[kind];
  if (id == null || !canView) return <ActivityLogSubtle>{` via ${meta.article}\u00a0${meta.noun}`}</ActivityLogSubtle>;
  return (
    <>
      <ActivityLogSubtle>{` via ${meta.noun} `}</ActivityLogSubtle>
      {meta.route ? (
        <a className={styles.link} href={`#/${meta.route}/${id}`} target="_blank" rel="noreferrer">
          {id}
        </a>
      ) : (
        <span className={styles.link}>{id}</span>
      )}
    </>
  );
}

function ChangeLog({ change, canView }: { change: StockChange; canView: (kind: StockDocumentKind) => boolean }) {
  const delta = change.to - change.from;
  const verb = delta >= 0 ? "increased" : "decreased";
  const location = <LocationValue location={inventoryLocationOf(change.locationId)} />;
  const numbers = (
    <>
      <ActivityLogRemoved>{quantity(change.from)}</ActivityLogRemoved>
      {` → ${quantity(change.to)} (${signed(delta)})`}
    </>
  );
  const date = new Date(change.at);
  const source = change.source;

  if (source.kind === "user") {
    // No person on record: "Someone" with the user icon (Figma 3412-23235).
    const user = source.userId == null ? undefined : usersById.get(source.userId);
    return (
      <ActivityLogItem
        symbol={user ? <AvatarUser size="xs" imageSrc={user.avatar} /> : <Icon icon="user" size={14} />}
        text={
          <>
            {user?.name ?? "Someone"}
            <ActivityLogSubtle>{` ${verb} `}</ActivityLogSubtle>
            {`quantity ${QUANTITY_NAME[change.quantity]}`}
            <ActivityLogSubtle> at </ActivityLogSubtle>
            {location}
            {": "}
            {numbers}
          </>
        }
        date={date}
      />
    );
  }

  return (
    <ActivityLogItem
      symbol={<Icon icon={DOCUMENT[source.kind].icon} size={14} />}
      text={
        <>
          {`Quantity ${QUANTITY_NAME[change.quantity]}`}
          <ActivityLogSubtle>{` ${verb} at `}</ActivityLogSubtle>
          {location}
          {": "}
          {numbers}
          <DocumentPart kind={source.kind} id={source.id} canView={canView(source.kind)} />
        </>
      }
      date={date}
    />
  );
}

interface InventoryHistoryTabProps {
  /** The product's stock changes, in any order — the tab sorts them newest first. */
  changes: StockChange[];
  /** Whether the user can open a document of this kind. A hidden one reads "via a job". Default: every kind. */
  canView?: (kind: StockDocumentKind) => boolean;
}

export default function InventoryHistoryTab({ changes, canView = () => true }: InventoryHistoryTabProps) {
  if (changes.length === 0) {
    return (
      <div className={styles.empty}>
        <EmptyState caption="No history" />
      </div>
    );
  }

  // Newest first, grouped by month — the group header names the month.
  const groups: { label: string; items: StockChange[] }[] = [];
  for (const change of [...changes].sort((a, b) => b.at.localeCompare(a.at))) {
    const label = MONTH_LABEL.format(new Date(change.at));
    const group = groups.find((g) => g.label === label);
    if (group) group.items.push(change);
    else groups.push({ label, items: [change] });
  }

  return (
    <ActivityLog>
      {groups.map((group) => (
        <ActivityLogGroup key={group.label} label={group.label}>
          {group.items.map((change) => (
            <ChangeLog key={change.id} change={change} canView={canView} />
          ))}
        </ActivityLogGroup>
      ))}
    </ActivityLog>
  );
}
