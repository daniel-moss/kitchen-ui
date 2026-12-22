// A PRODUCT'S LINKS TO VENDOR STORE CATALOGS — production
// `PriceBookItemCatalogLink` (a pricebook item ↔ one item of a connected
// e-commerce catalog). Added 2026-12-21 for the barcode suggestions under the
// "Barcode or QR code" field (Figma 3167-27861, Daniel's design).
//
// Kept: the catalog's name, the catalog item's name, SKU and barcode ("" when
// the store has none), whether the link is still connected, and when it was
// made. A product links to at most ONE item per catalog. Extended 2026-12-21
// for the product panel's "Vendors" tab (Figma 3200-51187): its "Catalogs"
// module lists these links, newest first.
//
// A catalog reaches the "Costs" module through a VENDOR: production's
// `Vendor.catalog` (the vendor form's "Catalog" field). Every vendor pointing
// at a connected catalog gets a cost row synced from it — see
// `syncedCatalogOf`.
//
// The rows cover every case of the field:
//   prod-start-relay          two catalogs with the SAME code → one chip,
//                             both catalog names in its tooltip
//   prod-condenser-fan-blade  two different codes → two chips; one is long
//                             and truncates at the chip's 160px
//   prod-txv-valve            a code another product already holds
//                             ("Walk-in door gasket, 36 in") → disabled chip
//   prod-r404a                the product's OWN saved code — clear the field
//                             and its chip stays enabled, with no message
//   prod-defrost-timer        a DISCONNECTED link and a link without a
//                             barcode → no chip at all
// INVENTED: the catalog item codes (the catalogs are the demo's vendors).

export interface CatalogLink {
  productId: string;
  /** The connected catalog's name — the store's vendor. */
  catalogName: string;
  /** The catalog item's barcode. "" when the store has none. */
  barcode: string;
  /** False once the link is disconnected: no updates and no suggestion. */
  isConnected: boolean;
  /** The catalog item's name — the product as the STORE calls it (production `catalog_item.name`). */
  itemName: string;
  /** The catalog item's SKU — the store's own code. "" when it has none. */
  sku: string;
  /** When the link was made (ANCHOR time; only the order is used). */
  connectedAt: string;
}

export const CATALOG_LINKS: CatalogLink[] = [
  { productId: "prod-start-relay", catalogName: "Pacific Refrigeration Parts", barcode: "0786198123456", isConnected: true, itemName: "Supco RCO410 start relay & capacitor", sku: "PRP-RCO410", connectedAt: "2026-03-02T10:00:00" },
  { productId: "prod-start-relay", catalogName: "Golden Gate Restaurant Supply", barcode: "0786198123456", isConnected: true, itemName: "Hard start kit RCO410", sku: "GGRS-RCO410", connectedAt: "2026-05-14T09:30:00" },

  { productId: "prod-condenser-fan-blade", catalogName: "Pacific Refrigeration Parts", barcode: "0841234567890", isConnected: true, itemName: "Condenser fan blade 10\"", sku: "PRP-FB1015", connectedAt: "2026-03-02T10:00:00" },
  { productId: "prod-condenser-fan-blade", catalogName: "Golden Gate Restaurant Supply", barcode: "GGRS-CFB10-000458812934", isConnected: true, itemName: "Fan blade, 10 in, CW", sku: "GGRS-CFB10", connectedAt: "2026-05-14T09:30:00" },

  { productId: "prod-txv-valve", catalogName: "Pacific Refrigeration Parts", barcode: "0012345678905", isConnected: true, itemName: "Sporlan EBSVE-1 TXV", sku: "PRP-EBSVE1", connectedAt: "2026-03-02T10:00:00" },

  { productId: "prod-r404a", catalogName: "Pacific Refrigeration Parts", barcode: "4006381333931", isConnected: true, itemName: "R-404A refrigerant, 24 lb", sku: "PRP-R404A-24", connectedAt: "2026-03-02T10:00:00" },

  { productId: "prod-defrost-timer", catalogName: "Pacific Refrigeration Parts", barcode: "0779912345671", isConnected: false, itemName: "Paragon 8145-20 defrost timer", sku: "PRP-8145-20", connectedAt: "2026-03-02T10:00:00" },
  { productId: "prod-defrost-timer", catalogName: "Golden Gate Restaurant Supply", barcode: "", isConnected: true, itemName: "Defrost timer", sku: "", connectedAt: "2026-05-14T09:30:00" },
];

export const catalogLinksOf = (productId: string) => CATALOG_LINKS.filter((link) => link.productId === productId);

/**
 * The catalog a vendor cost row is SYNCED from, or null when it is not:
 * the product has a CONNECTED link to a catalog AND the row's vendor points at
 * that same catalog (Daniel, 2026-12-21). A synced row's cost and part # come
 * from the store, so they cannot be edited, and the row cannot be deleted.
 * Disconnecting, the store dropping the item, or the vendor's "Catalog" field
 * changing all make it editable again.
 */
export const syncedCatalogOf = (links: CatalogLink[], vendorCatalogName: string | undefined) =>
  vendorCatalogName != null && links.some((link) => link.isConnected && link.catalogName === vendorCatalogName)
    ? vendorCatalogName
    : null;
