import { CREDIT_NOTES, INVOICES, JOBS, PRODUCT_ITEMS, PURCHASE_ORDERS, shiftDates } from "./db";
import { INVENTORY_LEVELS } from "./inventoryLevels";

// HOW A PRODUCT'S STOCK CHANGED — production's inventory `Event`s on a
// pricebook item (`inventory_updated` / `inventory_auto_adjusted` for "On
// hand", `orders_updated` / `orders_auto_adjusted` for "On order"). Added
// 2026-12-21 for the product side panel's "Inventory" → "History" segment
// (Figma 3392-45388).
//
// One row = one quantity at one location. Production writes them so:
//   - a person editing a location's level: one row per quantity they changed,
//     with their name, and no document;
//   - a document: the job, invoice, purchase order, credit note or vendor
//     credit that moved the stock, and no person. Stocking a purchase order
//     writes TWO rows at once: "On order" down, "On hand" up.
// A document id of `null` = the document was DELETED; the log then names its
// kind only ("via a job").
//
// R-404A is written BY HAND, on purpose: every case on one product, and its
// newest row at each location ENDS at that location's level in
// inventoryLevels.ts (warehouse 1 on hand / 2 on order, Mike's truck 2, Ana's
// truck 0, Oakland drop-point 1 on order).
//
// Every other tracked product's history is DERIVED (added 2026-12-21, Daniel:
// "Add history to more products"), like jobHistory.ts: walked BACKWARDS from
// each of its levels, so it always ends exactly at the level the "Levels"
// segment shows, and it is deterministic — the same product always gets the
// same history. "Oven door spring" keeps NO history: the empty state.
//
// INVENTED: the vendor credit "VC-0012" (the demo has no vendor credits table).
// The jobs, invoice, credit note and purchase orders are real demo rows.

export type StockQuantity = "onHand" | "onOrder";

export type StockDocumentKind = "job" | "invoice" | "purchaseOrder" | "creditNote" | "vendorCredit";

export type StockChangeSource =
  /** `userId` null = no person on record (a deleted user, a support import) — the log says "Someone". */
  | { kind: "user"; userId: number | null }
  | { kind: StockDocumentKind; id: string | null };

export interface StockChange {
  id: string;
  productId: string;
  locationId: string;
  quantity: StockQuantity;
  from: number;
  to: number;
  /** ISO, local time. */
  at: string;
  source: StockChangeSource;
}

type Row = Omit<StockChange, "id" | "productId">;

const R404A: Row[] = [
  // Main warehouse — on hand ends at 1, on order at 2.
  { locationId: "inv-warehouse", quantity: "onHand", from: 0, to: 4, at: "2026-06-16T08:10:00", source: { kind: "user", userId: 1 } },
  { locationId: "inv-warehouse", quantity: "onOrder", from: 0, to: 3, at: "2026-06-24T10:25:00", source: { kind: "purchaseOrder", id: "PO-7101" } },
  { locationId: "inv-warehouse", quantity: "onHand", from: 4, to: 3, at: "2026-06-26T14:40:00", source: { kind: "job", id: "JOB-1051" } },
  // Stocking: two rows at the same moment.
  { locationId: "inv-warehouse", quantity: "onOrder", from: 3, to: 0, at: "2026-06-30T09:05:00", source: { kind: "purchaseOrder", id: "PO-7101" } },
  { locationId: "inv-warehouse", quantity: "onHand", from: 3, to: 6, at: "2026-06-30T09:05:00", source: { kind: "purchaseOrder", id: "PO-7101" } },
  { locationId: "inv-warehouse", quantity: "onHand", from: 6, to: 5, at: "2026-07-06T16:20:00", source: { kind: "job", id: "JOB-1054" } },
  // A job that was deleted since.
  { locationId: "inv-warehouse", quantity: "onHand", from: 5, to: 4, at: "2026-07-14T11:45:00", source: { kind: "job", id: null } },
  { locationId: "inv-warehouse", quantity: "onHand", from: 4, to: 3, at: "2026-07-21T15:30:00", source: { kind: "job", id: "JOB-1056" } },
  // The invoice billed less than the job used — only the difference comes back.
  { locationId: "inv-warehouse", quantity: "onHand", from: 3, to: 3.5, at: "2026-07-22T09:50:00", source: { kind: "invoice", id: "INV-3164" } },
  { locationId: "inv-warehouse", quantity: "onHand", from: 3.5, to: 2.5, at: "2026-08-05T13:15:00", source: { kind: "vendorCredit", id: "VC-0012" } },
  { locationId: "inv-warehouse", quantity: "onHand", from: 2.5, to: 1.5, at: "2026-08-13T10:00:00", source: { kind: "job", id: "JOB-1079" } },
  { locationId: "inv-warehouse", quantity: "onHand", from: 1.5, to: 1, at: "2026-08-15T17:35:00", source: { kind: "user", userId: 3 } },
  { locationId: "inv-warehouse", quantity: "onOrder", from: 0, to: 2, at: "2026-08-23T08:30:00", source: { kind: "purchaseOrder", id: "PO-7120" } },

  // Mike's truck — on hand ends at 2.
  { locationId: "inv-truck-mike", quantity: "onHand", from: 0, to: 3, at: "2026-06-21T07:45:00", source: { kind: "user", userId: null } }, // "Someone" — no person on record.
  { locationId: "inv-truck-mike", quantity: "onHand", from: 3, to: 2, at: "2026-07-16T12:10:00", source: { kind: "job", id: "JOB-1085" } },
  { locationId: "inv-truck-mike", quantity: "onHand", from: 2, to: 3, at: "2026-07-31T14:55:00", source: { kind: "creditNote", id: "CN-4103" } },
  { locationId: "inv-truck-mike", quantity: "onHand", from: 3, to: 2, at: "2026-08-30T11:20:00", source: { kind: "job", id: "JOB-1106" } },

  // Ana's truck — on hand ends at 0.
  { locationId: "inv-truck-ana", quantity: "onHand", from: 0, to: 2, at: "2026-07-26T08:00:00", source: { kind: "user", userId: 2 } },
  { locationId: "inv-truck-ana", quantity: "onHand", from: 2, to: 0, at: "2026-09-02T15:40:00", source: { kind: "job", id: "JOB-1088" } },

  // Oakland drop-point — on order ends at 1.
  { locationId: "inv-drop-oakland", quantity: "onOrder", from: 0, to: 1, at: "2026-09-01T09:30:00", source: { kind: "purchaseOrder", id: "PO-7119" } },
];

// Written against the db ANCHOR (2026-09-04 09:00) like every other table,
// then moved onto the real calendar with the rest of the demo.
const SEED: StockChange[] = shiftDates(
  R404A.map((row, index) => ({ ...row, id: `stock-r404a-${index + 1}`, productId: "prod-r404a" })),
);

// ── Derived histories ────────────────────────────────────────────────────

/** Products that keep an empty history on purpose (the "No history" state). */
const NO_HISTORY = new Set(["prod-r404a", "prod-oven-door-spring"]);

/** A small deterministic hash, so a product's history never changes between visits. */
const hashOf = (text: string) => {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return hash >>> 0;
};

/** A tiny seeded random source: `pick(n)` → 0..n-1. */
const seeded = (key: string) => {
  let state = hashOf(key) || 1;
  return (n: number) => {
    state = Math.imul(state ^ (state >>> 15), 2246822507) ^ Math.imul(state ^ (state >>> 13), 3266489909);
    state = (state ^ (state >>> 16)) >>> 0;
    return state % n;
  };
};

// The documents a derived history may name — real demo rows only.
const WORK_JOBS = JOBS.filter((job) => job.status !== "draft" && job.status !== "upcoming").map((job) => job.id);
const INVOICE_IDS = INVOICES.map((invoice) => invoice.id);
const CREDIT_NOTE_IDS = CREDIT_NOTES.map((note) => note.id);
const PO_IDS = PURCHASE_ORDERS.map((po) => po.id);
/** The techs and office people who count stock (users.ts ids). */
const COUNTERS = [1, 2, 3, 4, 5, 6, 7, 8];

const ANCHOR_MS = new Date("2026-09-04T09:00:00").getTime();
const pad = (n: number) => String(n).padStart(2, "0");
/** A moment N days (and a clock time) before the anchor, local ISO — shifted later with the rest. */
const beforeAnchor = (days: number, hour: number, minute: number) => {
  const date = new Date(ANCHOR_MS - days * 86_400_000);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(hour)}:${pad(minute)}:00`;
};

/** One location's history, built backwards from its current level. */
function deriveLocation(productId: string, locationId: string, onHand: number, onOrder: number): Row[] {
  const pick = seeded(`${productId}|${locationId}`);
  const rows: Row[] = [];
  let hand = onHand;
  let days = 1 + pick(6);
  const time = () => [7 + pick(10), pick(12) * 5] as const;
  const at = () => {
    const [hour, minute] = time();
    return beforeAnchor(days, hour, minute);
  };
  const of = <T,>(list: T[]) => list[pick(list.length)];

  // What is on order now was ordered recently.
  if (onOrder > 0) {
    rows.push({ locationId, quantity: "onOrder", from: 0, to: onOrder, at: at(), source: { kind: "purchaseOrder", id: of(PO_IDS) } });
    days += 2 + pick(5);
  }

  // Older moves, newest first while we walk back.
  const steps = 2 + pick(5);
  for (let step = 0; step < steps; step += 1) {
    const roll = pick(10);
    if (roll < 5 || hand > 6) {
      // A job used some: before it, there was more.
      const used = 1 + pick(2);
      rows.push({ locationId, quantity: "onHand", from: hand + used, to: hand, at: at(), source: { kind: "job", id: of(WORK_JOBS) } });
      hand += used;
    } else if (roll < 7 && hand >= 3) {
      // A purchase order was stocked: on order down and on hand up, at the same moment.
      const count = 2 + pick(Math.min(4, hand - 1)); // never more than is on the shelf now
      const id = of(PO_IDS);
      const when = at();
      rows.push({ locationId, quantity: "onHand", from: hand - count, to: hand, at: when, source: { kind: "purchaseOrder", id } });
      rows.push({ locationId, quantity: "onOrder", from: count, to: 0, at: when, source: { kind: "purchaseOrder", id } });
      days += 3 + pick(6);
      rows.push({ locationId, quantity: "onOrder", from: 0, to: count, at: at(), source: { kind: "purchaseOrder", id } });
      hand -= count;
    } else if (roll < 8 && hand >= 1) {
      // A credit note put one back.
      rows.push({ locationId, quantity: "onHand", from: hand - 1, to: hand, at: at(), source: { kind: "creditNote", id: of(CREDIT_NOTE_IDS) } });
      hand -= 1;
    } else if (roll < 9) {
      // An invoice billed one more than the job had used.
      rows.push({ locationId, quantity: "onHand", from: hand + 1, to: hand, at: at(), source: { kind: "invoice", id: of(INVOICE_IDS) } });
      hand += 1;
    } else {
      // Someone recounted the shelf.
      const diff = pick(2) === 0 ? 1 : -1;
      if (hand - diff >= 0) {
        rows.push({ locationId, quantity: "onHand", from: hand - diff, to: hand, at: at(), source: { kind: "user", userId: of(COUNTERS) } });
        hand -= diff;
      }
    }
    days += 3 + pick(12);
  }

  // The first count: someone set the starting quantity.
  if (hand !== 0) rows.push({ locationId, quantity: "onHand", from: 0, to: hand, at: at(), source: { kind: "user", userId: of(COUNTERS) } });
  return rows;
}

const DERIVED: StockChange[] = shiftDates(
  PRODUCT_ITEMS.filter((product) => product.trackInventory && !NO_HISTORY.has(product.id)).flatMap((product) =>
    INVENTORY_LEVELS.filter((level) => level.productId === product.id && (level.onHand !== 0 || (level.onOrder ?? 0) > 0))
      .flatMap((level) => deriveLocation(product.id, level.locationId, level.onHand, level.onOrder ?? 0))
      .map((row, index) => ({ ...row, id: `stock-${product.id}-${index + 1}`, productId: product.id })),
  ),
);

/** A product's stock changes, OLDEST first (production's order); the log reverses them. */
export const stockChangesOf = (productId: string): StockChange[] =>
  [...SEED, ...DERIVED].filter((change) => change.productId === productId).sort((a, b) => a.at.localeCompare(b.at));
