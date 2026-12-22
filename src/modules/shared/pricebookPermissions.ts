import { hasPermission } from "../../data/db";

// The signed-in user's pricebook permissions, in the shape every pricebook
// side panel takes (`permissions` prop). Figma "↳ Shared Behavior" → Review
// (3086-18740): "Confirm" is shown only with "Pricebook Edit" = Full Access,
// "Delete" only with "Pricebook Delete" = Full Access. Production gates the
// item's edit page — every pen — on the same Edit level.
//
// Read at render time, never cached: Demo settings writes into COMPANY.
// Deactivate / Reactivate (the header's context menu) need "Pricebook Delete"
// ≥ Restricted (Figma 3091-27259, Daniel 2026-12-17). Production today saves
// the active flag through the edit, which needs Edit Full.
export function pricebookPermissions() {
  return {
    edit: hasPermission("pricebook", "edit", "full"),
    remove: hasPermission("pricebook", "delete", "full"),
    deactivate: hasPermission("pricebook", "delete", "restricted"),
    // Read by the Product panel only: its "Vendors" tab ("Vendor costs" module).
    listVendors: hasPermission("vendors", "list", "restricted"),
    // Read by the Product panel only: its "Inventory" → "History" segment.
    viewHistory: hasPermission("pricebook", "view", "full"),
    // …and which documents its logs may link to. The Demo holds no PO or
    // bill permissions, so those stay open.
    viewDocuments: {
      job: hasPermission("jobs", "view", "full"),
      invoice: hasPermission("invoices", "view", "full"),
      creditNote: hasPermission("invoices", "view", "full"),
    },
  };
}
