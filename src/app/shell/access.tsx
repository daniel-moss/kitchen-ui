import EmptyState from "../../components/EmptyState/EmptyState";
import TopBarNav from "../../components/TopBarNav/TopBarNav";
import TopBarNavLeftElements from "../../components/TopBarNav/TopBarNavLeftElements";
import TopBarNavTitle from "../../components/TopBarNav/TopBarNavTitle";
import { hasPermission, ViewerPermissions } from "../../data/db";

import { AppBottomBar, Page } from "./appShell";

import styles from "../App.module.scss";

// What the signed-in user's permissions open in the Demo (Daniel, 2026-12-15:
// "make the app read the settings"). Production's rules, read from
// `roopairs_api` (the web app's navigation hooks and the list pages):
//
// - List = Full puts an object's pages in the navigation and lets them open.
// - View = Full lets a row open the record's details.
// - Create ≥ Restricted shows the Create menu entries and the "New" buttons —
//   except the pricebook, where every action asks for Full.
//
// Read at RENDER time from COMPANY (CompanySettingsStore re-renders the app
// when a setting changes) — never cached.

/** The object whose permissions a list page follows. Pages not listed are open to everyone. */
const PAGE_OBJECT: Partial<Record<Page, keyof ViewerPermissions>> = {
  jobs: "jobs",
  series: "jobs",
  estimates: "estimates",
  invoices: "invoices",
  creditNotes: "invoices",
  labor: "pricebook",
  products: "pricebook",
  other: "pricebook",
  discounts: "pricebook",
  taxRates: "pricebook",
  vendors: "vendors",
};

/** List = Full: the page shows in the navigation and opens. */
export function canOpenPage(page: Page): boolean {
  const object = PAGE_OBJECT[page];
  return object == null || hasPermission(object, "list", "full");
}

/** View = Full: a row opens the record. */
export function canViewRecords(object: keyof ViewerPermissions): boolean {
  return hasPermission(object, "view", "full");
}

/**
 * The create entries. The web app shows them at Create ≥ Restricted (a
 * Restricted user saves drafts); the pricebook asks for Full everywhere.
 */
export function canCreate(object: keyof ViewerPermissions): boolean {
  return hasPermission(
    object,
    "create",
    object === "pricebook" ? "full" : "restricted",
  );
}

/**
 * The work area for a page or record the user may not open — reached through
 * a saved link or the default start page. The title keeps the page's name so
 * the user knows where they are.
 */
export function NoAccessPage({
  title,
  page,
  mobile,
  onNavigate,
}: {
  title: string;
  /** The page the bottom bar marks active. */
  page: Page;
  mobile: boolean;
  onNavigate: (next: Page) => void;
}) {
  const bar = (
    <TopBarNav
      className={styles.topBar}
      breakpoint={mobile ? "mobile" : "desktop"}
    >
      <TopBarNavLeftElements>
        <TopBarNavTitle title={title} />
      </TopBarNavLeftElements>
    </TopBarNav>
  );
  const body = (
    <div className={styles.mainArea}>
      <div className={styles.noResults}>
        <EmptyState
          className={styles.tableEmptyState}
          icon="lock"
          title="No access"
          caption="Your permissions do not allow this page. Ask an admin to change them"
        />
      </div>
    </div>
  );
  return mobile ? (
    <div className={styles.mobile}>
      {bar}
      {body}
      <AppBottomBar page={page} onNavigate={onNavigate} />
    </div>
  ) : (
    <div className={styles.workArea}>
      {bar}
      {body}
    </div>
  );
}
