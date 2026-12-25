// THE demo database — one simulated service company, shared by the demo app,
// every module and every prototype. Schema in types.ts (mirrors production
// models), data in db.ts, browsable in Storybook under Data → Database.
// Import from here:
//
//   import { CLIENTS, locationsOf, warrantiesOf } from "../../data/db";

import { BILLS, CLIENT_CONTACTS, COMPANY, CLIENTS, CREDIT_NOTES, EQUIPMENT, EQUIPMENT_FILES, EQUIPMENT_LABELS, ESTIMATES, INVOICES, JOB_LABELS, JOB_SERIES, JOBS, LABOR_ITEMS, LOCATION_CONTACTS, LOCATIONS, PRODUCT_ITEMS, PURCHASE_ORDERS, SHIPPING_CARRIERS, SHIPPING_METHODS, TAX_RATE_ITEMS, TODAY, VENDORS, WARRANTIES } from "./db";
import { Bill, Client, ClientContact, CreditNote, Equipment, EquipmentLabel, Estimate, Invoice, Job, JobLabel, JobSeries, JobSubStatusRecord, LaborItem, Location, LocationContact, ProductItem, PurchaseOrder, TaxRateItem, Vendor, Warranty, PermissionAction, PermissionLevel, ViewerPermissions, RequirableEquipmentField } from "./types";

export * from "./types";
export {
  TODAY,
  CLIENTS,
  CLIENT_LABELS,
  TAX_RATES,
  CLIENT_CONTACTS,
  LOCATIONS,
  LOCATION_CONTACTS,
  EQUIPMENT,
  EQUIPMENT_FILES,
  EQUIPMENT_LABELS,
  EQUIPMENT_CATEGORIES,
  EQUIPMENT_TYPES,
  OWNERSHIP_TYPES,
  WARRANTIES,
  JOBS,
  JOB_SERIES,
  ESTIMATES,
  ESTIMATE_LABELS,
  INVOICES,
  INVOICE_LABELS,
  CREDIT_NOTES,
  CREDIT_NOTE_LABELS,
  VENDORS,
  VENDOR_LABELS,
  BILLS,
  BILL_LABELS,
  PURCHASE_ORDERS,
  PO_LABELS,
  SHIPPING_CARRIERS,
  SHIPPING_METHODS,
  SERVICES,
  LABOR_ITEMS,
  LABOR_LABELS,
  LABOR_SUBTYPES,
  PRODUCT_ITEMS,
  PRODUCT_LABELS,
  PRODUCT_SUBTYPES,
  VENDOR_PART_COSTS,
  OTHER_ITEMS,
  OTHER_LABELS,
  OTHER_SUBTYPES,
  DISCOUNT_ITEMS,
  DISCOUNT_LABELS,
  DISCOUNT_SUBTYPES,
  TAX_RATE_ITEMS,
  TAX_RATE_LABELS,
  QUICKBOOKS_ACCOUNTS,
  QUICKBOOKS_COGS_ACCOUNTS,
  QUICKBOOKS_ASSET_ACCOUNTS,
  INVENTORY_LOCATIONS,
  QUICKBOOKS_VENDORS,
  JOB_LABELS,
  JOB_SOURCES,
  branchOf,
  subStatusesAsked,
  GENERIC_REASON_HELP,
  subStatusesFor,
  isInternalHold,
  JOB_SUB_STATUSES,
  BRANCHES,
  JOB_FORMS,
  FORM_TEMPLATES,
  COMPANY,
} from "./db";

const index = <T extends { id: string }>(rows: T[]) => new Map(rows.map((row) => [row.id, row]));

/**
 * Unpaid invoice dollars across the client's locations — compared against
 * `creditLimit` for the "credit limit reached" client issue. Production sums
 * the Pending + Sent statuses; in the badge-status model (2026-09-14) those
 * are draft + unsent + outstanding (a derived-Overdue invoice is stored
 * "outstanding", so it counts by construction).
 */
export const outstandingBalanceOf = (clientId: string): number =>
  LOCATIONS.filter((location) => location.clientId === clientId)
    .flatMap((location) => INVOICES.filter((invoice) => invoice.locationId === location.id))
    .filter((invoice) => invoice.status === "draft" || invoice.status === "unsent" || invoice.status === "outstanding")
    .reduce((sum, invoice) => sum + invoice.total, 0);

const CLIENT_BY_ID = index(CLIENTS);
const LOCATION_BY_ID = index(LOCATIONS);
const EQUIPMENT_BY_ID = index(EQUIPMENT);
const JOB_BY_ID = index(JOBS);
const VENDOR_BY_ID = index(VENDORS);

export const clientById = (id: string): Client | undefined => CLIENT_BY_ID.get(id);
export const locationById = (id: string): Location | undefined => LOCATION_BY_ID.get(id);
export const equipmentById = (id: string): Equipment | undefined => EQUIPMENT_BY_ID.get(id);
export const jobById = (id: string): Job | undefined => JOB_BY_ID.get(id) ?? SESSION_JOBS.get(id);

// Jobs a demo CREATED this session (the app's "New job" form → "Save as
// draft", 2026-12-05). The JOBS array stays the frozen literal it always was;
// this map only lets `jobById` find a new job, so every module that looks a
// job up (Job Details and its forms) works on it like on a database row. In
// memory — a reload forgets it, like the app store. Written ONLY by the app
// store (`src/app/store/AppStore.tsx`).
const SESSION_JOBS = new Map<string, Job>();
/** Adds — or replaces, on a later save — a job created in this session. */
export const putSessionJob = (job: Job) => {
  SESSION_JOBS.set(job.id, job);
};
/** The next free internal job number, counting this session's new jobs. */
export const nextJobId = (): string =>
  `JOB-${Math.max(...[...JOBS, ...SESSION_JOBS.values()].map((row) => Number(row.id.split("-")[1]) || 0)) + 1}`;
export const vendorById = (id: string): Vendor | undefined => VENDOR_BY_ID.get(id);

/**
 * A job's SUB-STATUS record, or undefined when it has none — which is the
 * normal case: only a paused or on-hold job can carry one. Production shows
 * this name INSTEAD of the generic status label wherever it exists
 * (`getJobStatusOrSubStatusLabel`).
 */
export const subStatusOf = (job: Job): JobSubStatusRecord | undefined =>
  job.subStatusId == null ? undefined : COMPANY.jobSubStatuses.find((sub) => sub.id === job.subStatusId);

/**
 * The job that RECALLS this one — the other end of `recallToId`. The Related
 * module shows it as a "Recall" row, the mirror of the "Recall to" row on the
 * recalling side (Figma 24735-109840, 2026-10-05).
 *
 * A job can be on BOTH ends at once: a second return visit recalls the first
 * recall, so that middle job shows two rows. There is at most one of each —
 * nothing in the data creates two recalls of the same job.
 */
export const recallOf = (jobId: string): Job | undefined => JOBS.find((job) => job.recallToId === jobId);

export const estimateById = (id: string): Estimate | undefined => ESTIMATES.find((estimate) => estimate.id === id);

/**
 * An estimate's requested down payment and what came in. The database stores
 * only the outcome, so the demo derives the amounts: 30% of the total is
 * requested, and "partially paid" means half of it. null = not requested.
 */
export const downPaymentAmountsOf = (estimate: Estimate): { requested: number; paid: number } | null => {
  if (estimate.downPayment === "notRequired") return null;
  const requested = Math.round(estimate.total * 30) / 100;
  const paid = { unpaid: 0, partiallyPaid: Math.round(requested * 50) / 100, paid: requested }[estimate.downPayment];
  return { requested, paid };
};

/**
 * The estimate a job was CREATED FROM — production `Job.estimate`. An
 * estimate's `jobId` means either end ("turned into, or written for, a job"),
 * so only a JOBBED one is the job's parent: an estimate still awaiting
 * approval was written for the job, it did not create it.
 */
export const parentEstimateOf = (jobId: string): Estimate | undefined =>
  ESTIMATES.find((estimate) => estimate.jobId === jobId && estimate.status === "jobbed");

// ---- down the hierarchy ----------------------------------------------------

export const locationsOf = (clientId: string) => LOCATIONS.filter((row) => row.clientId === clientId);
export const clientContactsOf = (clientId: string) => CLIENT_CONTACTS.filter((row) => row.clientId === clientId);
export const locationContactsOf = (locationId: string) => LOCATION_CONTACTS.filter((row) => row.locationId === locationId);
export const equipmentOf = (locationId: string) => EQUIPMENT.filter((row) => row.locationId === locationId);
export const warrantiesOf = (equipmentId: string) => WARRANTIES.filter((row) => row.equipmentId === equipmentId);
/** One saved contact by id, from either table — what the "Contact" side panel is opened with. */
export const clientContactById = (id: string): ClientContact | undefined => CLIENT_CONTACTS.find((row) => row.id === id);
export const locationContactById = (id: string): LocationContact | undefined => LOCATION_CONTACTS.find((row) => row.id === id);
/** One warranty by id — what the "Warranty" side panel is opened with. */
export const warrantyById = (id: string): Warranty | undefined => WARRANTIES.find((row) => row.id === id);
/** One tax rate by id — what the "Tax rate" side panel is opened with. */
export const taxRateItemById = (id: string): TaxRateItem | undefined => TAX_RATE_ITEMS.find((row) => row.id === id);
/** One labor rate by id — what the "Labor rate" side panel is opened with. */
export const laborItemById = (id: string): LaborItem | undefined => LABOR_ITEMS.find((row) => row.id === id);
/** One product by id — what the "Product" side panel is opened with. */
export const productItemById = (id: string): ProductItem | undefined => PRODUCT_ITEMS.find((row) => row.id === id);
export const equipmentFilesOf = (equipmentId: string) => EQUIPMENT_FILES.filter((row) => row.equipmentId === equipmentId);
export const jobsOf = (locationId: string) => JOBS.filter((row) => row.locationId === locationId);
export const estimatesOf = (locationId: string) => ESTIMATES.filter((row) => row.locationId === locationId);
export const invoicesOf = (locationId: string) => INVOICES.filter((row) => row.locationId === locationId);
/** A CLIENT's credit notes — the one table that hangs off the client directly. */
export const creditNotesOf = (clientId: string) => CREDIT_NOTES.filter((row) => row.clientId === clientId);
export const jobSeriesOf = (locationId: string) => JOB_SERIES.filter((row) => row.locationId === locationId);
/** A VENDOR's bills — the accounts-payable side, off the client hierarchy entirely. */
export const billsOf = (vendorId: string) => BILLS.filter((row) => row.vendorId === vendorId);
/** A VENDOR's purchase orders — the buying side of the same relationship. */
export const purchaseOrdersOf = (vendorId: string) => PURCHASE_ORDERS.filter((row) => row.vendorId === vendorId);

// ---- up the hierarchy ------------------------------------------------------

/** The client a location belongs to. Every location has one. */
export const clientOfLocation = (location: Location): Client => CLIENT_BY_ID.get(location.clientId)!;

/** A job's location, and through it its client. */
export const locationOfJob = (job: Job): Location => LOCATION_BY_ID.get(job.locationId)!;
export const clientOfJob = (job: Job): Client => clientOfLocation(locationOfJob(job));
export const locationOfEstimate = (estimate: Estimate): Location => LOCATION_BY_ID.get(estimate.locationId)!;
export const locationOfInvoice = (invoice: Invoice): Location => LOCATION_BY_ID.get(invoice.locationId)!;
/** A credit note's client — direct, no location in between. */
export const clientOfCreditNote = (creditNote: CreditNote): Client => CLIENT_BY_ID.get(creditNote.clientId)!;
export const locationOfSeries = (series: JobSeries): Location => LOCATION_BY_ID.get(series.locationId)!;
/** A bill's vendor — its "Billing Vendor". Every bill has one. */
export const vendorOfBill = (bill: Bill): Vendor => VENDOR_BY_ID.get(bill.vendorId)!;
/** A purchase order's vendor — its "Purchasing Vendor". Every PO has one. */
export const vendorOfPurchaseOrder = (po: PurchaseOrder): Vendor => VENDOR_BY_ID.get(po.vendorId)!;

// ---- shipping (purchase orders) --------------------------------------------

const CARRIER_NAME = new Map(SHIPPING_CARRIERS.map((option) => [option.id, option.name]));
const METHOD_NAME = new Map(SHIPPING_METHODS.map((option) => [option.id, option.name]));

/**
 * A PO's carrier NAME — the preset's label, or the user's custom name when
 * the carrier is "other". Null when unset, and also when an "other" carrier
 * has a blank name (nothing to show — such a row falls under the filter's
 * "No carrier", the settled empty-Other rule).
 */
export const shippingCarrierOf = (po: PurchaseOrder): string | null =>
  po.shippingCarrierId == null
    ? null
    : po.shippingCarrierId === "other"
      ? po.shippingCarrierOtherName?.trim() || null
      : (CARRIER_NAME.get(po.shippingCarrierId) ?? null);

/** A PO's method NAME — the same rules as `shippingCarrierOf`. */
export const shippingMethodOf = (po: PurchaseOrder): string | null =>
  po.shippingMethodId == null
    ? null
    : po.shippingMethodId === "other"
      ? po.shippingMethodOtherName?.trim() || null
      : (METHOD_NAME.get(po.shippingMethodId) ?? null);

/**
 * The combined display string the Shipping COLUMN prints — "FedEx Ground",
 * with either half standing alone when the other is unset — production's
 * `get_shipping_details` ("{carrier} {method}", custom names substituted).
 * Null when neither half is set.
 */
export function shippingOf(po: PurchaseOrder): string | null {
  const parts = [shippingCarrierOf(po), shippingMethodOf(po)].filter((part) => part != null);
  return parts.length === 0 ? null : parts.join(" ");
}

// The Job Details page's per-job prose and timeline (added 2026-09-26).
export { estimateReasonForCall, reasonForCall, techInstructions, workSummary, draftSummary, startedAt, completedAt, putSessionJobWords } from "./jobNarrative";

// How each job got to its status, and the time tracked on it (2026-09-26).
export { historyOf, JOB_HISTORY, trackedSecondsByUser } from "./jobHistory";
export type { JobHistory, JobSession, JobTransition } from "./jobHistory";

// What a job cost — labour, parts and fees, derived from the job (2026-09-28).
export { chargesOf, chargesTotal, discountsOf, editingLocksOf, inventoryProductsOf } from "./jobCharges";
export { activeInventoryLocations, INVENTORY_LEVELS, inventoryLevelsOf, inventoryLocationOf, inventoryLocations, onHandAt } from "./inventoryLevels";
export type { InventoryLevel } from "./inventoryLevels";
export { stockChangesOf } from "./stockChanges";
export { CATALOG_LINKS, catalogLinksOf, syncedCatalogOf } from "./catalogLinks";
export type { CatalogLink } from "./catalogLinks";
export type { StockChange, StockChangeSource, StockDocumentKind, StockQuantity } from "./stockChanges";
export type { Charge, ChargeGroup, DiscountLine, LaborLine, OtherLine, ProductLine } from "./jobCharges";

// The modifiers of the demo pricebook items, by item id (2026-12-18).
export { PRICEBOOK_MODIFIERS } from "./modifiers";
// Client price overrides + the labor line's price math (2026-12-23).
export { CLIENT_GENERAL_OVERRIDES, CLIENT_ITEM_OVERRIDES } from "./clientOverrides";
export type { ClientGeneralOverride, ClientItemOverride } from "./clientOverrides";
export * from "./linePricing";

// The files a visit produced (2026-09-28).
export { filesOf } from "./jobFiles";
export type { JobFile, JobFileKind } from "./jobFiles";

// ---- equipment -------------------------------------------------------------

const EQUIPMENT_LABEL_BY_ID = index(EQUIPMENT_LABELS);
const JOB_LABEL_BY_ID = index(JOB_LABELS);

/** An equipment's label records, in the order the equipment stores them. */
/** A job's labels, in the order the job stores them (production `JobLabel`). */
export const jobLabelsOf = (job: Job): JobLabel[] =>
  job.labelIds.map((id) => JOB_LABEL_BY_ID.get(id)).filter((row): row is JobLabel => row != null);

/**
 * A label created from the Labels picker joins the workspace's table (and the
 * id lookup) for the rest of the session, so a record can keep it by id.
 * Returns the label — the existing one when the name is already taken.
 */
export const addEquipmentLabel = (name: string): EquipmentLabel => {
  const existing = EQUIPMENT_LABELS.find((label) => label.name === name);
  if (existing != null) return existing;
  const label = { id: `equipment-label-${name.toLowerCase().replace(/\W+/g, "-")}`, name };
  EQUIPMENT_LABELS.push(label);
  EQUIPMENT_LABEL_BY_ID.set(label.id, label);
  return label;
};

export const equipmentLabelsOf = (equipment: Equipment): EquipmentLabel[] =>
  equipment.labelIds.map((id) => EQUIPMENT_LABEL_BY_ID.get(id)).filter((row): row is EquipmentLabel => row != null);

/**
 * One warranty's state against the demo clock. "upcoming" is a warranty whose
 * start date has not arrived yet; a warranty with NO end date never expires
 * (production leaves `date_end` blank for lease-length coverage).
 */
export type WarrantyState = "active" | "upcoming" | "expired";

export function warrantyStateOf(warranty: Warranty): WarrantyState {
  const today = TODAY.getTime();
  if (new Date(warranty.startDate).getTime() > today) return "upcoming";
  if (warranty.endDate == null) return "active";
  return new Date(warranty.endDate).getTime() < today ? "expired" : "active";
}

/**
 * An equipment's overall warranty coverage — the value the side panel's
 * "Warranty" row shows (Figma 21958-10447):
 *   covered   — every warranty is active or upcoming,
 *   partial   — active/upcoming AND expired ones side by side,
 *   expired   — every warranty has expired,
 *   none      — no warranties logged at all.
 */
export type WarrantyCoverage = "covered" | "partial" | "expired" | "none";

export function warrantyCoverageOf(equipmentId: string): WarrantyCoverage {
  const states = warrantiesOf(equipmentId).map(warrantyStateOf);
  if (states.length === 0) return "none";
  const expired = states.filter((state) => state === "expired").length;
  if (expired === 0) return "covered";
  return expired === states.length ? "expired" : "partial";
}

/**
 * The three object tables that reference an equipment — the History tab's
 * groups, always in this order. Rows still sitting in their FIRST status are
 * left out ("Pending state objects are not shown here"): the db marks exactly
 * those with a null `statusChangedAt`, which is also what the tab sorts on.
 */
export const jobsForEquipment = (equipmentId: string): Job[] => JOBS.filter((row) => row.equipmentIds.includes(equipmentId));

export const estimatesForEquipment = (equipmentId: string): Estimate[] =>
  ESTIMATES.filter((row) => row.equipmentIds?.includes(equipmentId) === true && row.statusChangedAt != null);

export const invoicesForEquipment = (equipmentId: string): Invoice[] =>
  INVOICES.filter((row) => row.equipmentIds?.includes(equipmentId) === true && row.statusChangedAt != null);

const LEVEL_RANK: Record<PermissionLevel, number> = { none: 0, restricted: 1, full: 2 };

/**
 * Does the signed-in user have at least `level` for this object and action?
 * Production's `hasPermission(key, PERMISSION_LEVEL.X)`. Reads COMPANY at call
 * time, so a Demo-settings change applies on the next render.
 */
/**
 * The signed-in user may change a Subtype (production
 * `cannot_classify_subtypes` off). Read at render time.
 */
export function canClassifySubtypes(): boolean {
  return COMPANY.viewerFlags.canClassifySubtypes;
}

/**
 * The signed-in user may see a job's money (production
 * `cannot_view_job_financials` off). Read at render time.
 */
export function canViewJobFinancials(): boolean {
  return COMPANY.viewerFlags.canViewJobFinancials;
}

/** How each requirable field is NAMED in the missing-fields warning (production verbose names, sentence case). */
export const REQUIRABLE_EQUIPMENT_FIELD_LABELS: Record<RequirableEquipmentField, string> = {
  type: "Equipment type",
  manufacturer: "Manufacturer",
  modelNumber: "Model number",
  serialNumber: "Serial number",
  physicalLocation: "Location in building",
  installationDate: "Installation date",
  notes: "Notes",
};

/**
 * The company's required fields this piece leaves empty, in the settings'
 * order (production `get_missing_required_equipment_field_labels`). Read at
 * call time, so a Demo-settings change applies on the next render.
 */
export function missingRequiredEquipmentFields(piece: Equipment): RequirableEquipmentField[] {
  return COMPANY.requiredEquipmentFields.filter((field) => {
    const value = piece[field];
    return value == null || String(value).trim() === "";
  });
}

/**
 * A job line's "Equipment attribution" is OPEN: it lists all equipment at the
 * service location and can create equipment (production
 * `feature_open_equipment_attribution_enabled`). A viewer with Equipment List
 * below Restricted gets the closed list.
 */
export function isEquipmentAttributionOpen(): boolean {
  return COMPANY.featureOpenEquipmentAttributionEnabled && hasPermission("equipment", "list", "restricted");
}

export function hasPermission(
  object: keyof ViewerPermissions,
  action: PermissionAction,
  level: Exclude<PermissionLevel, "none"> = "restricted",
): boolean {
  return LEVEL_RANK[COMPANY.viewerPermissions[object][action]] >= LEVEL_RANK[level];
}
