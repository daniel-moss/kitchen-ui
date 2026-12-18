import DisplayModule from "../../components/DisplayModule/DisplayModule";
import { Icon } from "../../components/Icon/Icon";
import IconButton from "../../components/IconButton/IconButton";
import ValueDisplay from "../../components/ValueDisplay/ValueDisplay";
import ValueDisplayGroup from "../../components/ValueDisplay/ValueDisplayGroup";

import { accountNameIn, DEMO_ACCOUNT_LISTS, lastSyncOf, PricebookAccountLists, PricebookAccounting, syncStatusOf } from "./pricebookAccounting";

// The pricebook "Accounting" module — the whole "Accounting" tab, SHARED by
// every pricebook item (Figma "↳ Shared Tabs" → Accounting 3091-22787,
// Overview 25-5032, Warning 3086-18644, Sync Status 25-5038).
//
// The tab only exists "when a service company uses QuickBooks Desktop AND
// chose the 'Detailed Split' line-item setup" — for a TAX RATE, with QuickBooks
// Desktop "whatever the line-item setting" (2026-11-23). The caller decides,
// because only it knows the company.
//
// A TAX RATE (`isTaxRate`) has no revenue account: its first row is "Tax
// collection agency" (a QuickBooks vendor), and the warning "fires only when
// Tax collection agency is missing".
//
//   Revenue account          always. Wraps.
//   Cost of goods account    only for an "Inventory" product. Wraps.
//   Inventory asset account  only for an "Inventory" product. Wraps.
//   Sync status              "Synced" / "Not synced" — hidden in Review.
//   Last sync                hidden in Review, and only with a value.
//
// WARNING "fires only when Revenue account is missing": the warning ring, the
// "Key details missing!" banner and the amber "No Revenue account". An empty
// inventory account is required too, but warns on its own row only (amber
// "No Cost of goods account", Figma 3254-82501 / 3254-82536).

interface AccountingModuleProps {
  accounting: PricebookAccounting;
  /** An "Inventory" product: adds Cost of goods + Inventory asset account. */
  showInventoryAccounts?: boolean;
  /** A tax rate: "Tax collection agency" replaces "Revenue account". */
  isTaxRate?: boolean;
  /** The account lists the names come from. Default: the demo company's. */
  accounts?: PricebookAccountLists;
  onEdit: () => void;
  /** Hidden while the item is inactive, or without the edit permission. */
  canEdit?: boolean;
  /** Hide "Sync status" and "Last sync" — true while in Review. */
  hideSyncStatus?: boolean;
  isLoading?: boolean;
}

export default function AccountingModule({
  accounting,
  showInventoryAccounts = false,
  isTaxRate = false,
  accounts = DEMO_ACCOUNT_LISTS,
  onEdit,
  canEdit = true,
  hideSyncStatus = false,
  isLoading = false,
}: AccountingModuleProps) {
  const sync = syncStatusOf(accounting);
  const lastSync = lastSyncOf(accounting);
  const revenue = accountNameIn(accounts.revenue, accounting.revenueAccountId);
  const agency = accounts.vendors.find((vendor) => vendor.id === accounting.taxAgencyVendorId)?.name;
  const missing = !isLoading && (isTaxRate ? agency == null : revenue == null);
  const cogs = accountNameIn(accounts.cogs, accounting.cogsAccountId);
  const asset = accountNameIn(accounts.asset, accounting.assetAccountId);

  return (
    <DisplayModule
      title="Accounting"
      status={missing ? "warning" : "none"}
      banner={missing ? { children: "Key details missing!" } : undefined}
      slotRight={
        isLoading || !canEdit ? undefined : (
          <IconButton icon="pen" variant="ghost" size="md" aria-label="Edit accounting" onClick={onEdit} />
        )
      }
      content={
        <ValueDisplayGroup>
          {isTaxRate ? (
            <ValueDisplay label="Tax collection agency" value={agency} isWarning={missing} isLoading={isLoading} />
          ) : (
            <ValueDisplay label="Revenue account" value={revenue} isWarning={missing} isLoading={isLoading} />
          )}
          {showInventoryAccounts && (
            <ValueDisplay
              label="Cost of goods account"
              value={cogs}
              isWarning={!isLoading && cogs == null}
              isLoading={isLoading}
            />
          )}
          {showInventoryAccounts && (
            <ValueDisplay
              label="Inventory asset account"
              value={asset}
              isWarning={!isLoading && asset == null}
              isLoading={isLoading}
            />
          )}
          {!hideSyncStatus && (
            <ValueDisplay
              label="Sync status"
              value={sync.value}
              valueColor={sync.color}
              slotLeft={sync.icon == null ? undefined : <Icon icon={sync.icon} pack="solid" size={14} />}
              isLoading={isLoading}
            />
          )}
          {!hideSyncStatus && (lastSync != null || isLoading) && (
            <ValueDisplay label="Last sync" value={lastSync} isLoading={isLoading} />
          )}
        </ValueDisplayGroup>
      }
    />
  );
}
