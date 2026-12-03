import { useState } from "react";

import AlertBanner from "../components/AlertBanner/AlertBanner";
import Button from "../components/Button/Button";
import GroupLabel from "../components/GroupLabel/GroupLabel";
import SidebarNavItem from "../components/SidebarNav/SidebarNavItem";
import TabGroup from "../components/Tabs/TabGroup";
import TabItem from "../components/Tabs/TabItem";
import { toast } from "../components/Toast/Toaster";
import TopBarNav from "../components/TopBarNav/TopBarNav";
import TopBarNavLeftElements from "../components/TopBarNav/TopBarNavLeftElements";
import TopBarNavTitle from "../components/TopBarNav/TopBarNavTitle";
import { CompanySettings } from "../data/db";
import useIsDesktop, { Breakpoint } from "../hooks/useIsDesktop";

import { AppBottomBar, Page } from "./shell/appShell";
import {
  sectionById,
  SETTINGS_GROUPS,
  SECTION_TABS,
  SETTINGS_SECTIONS,
  SettingsSection,
  SettingsSectionForm,
  SettingsSectionId,
  SUB_STATUS_ROWS,
} from "./DemoSettingsSections";
import { COMPANY_DEFAULTS, useCompanySettings } from "./store/CompanySettingsStore";

import appStyles from "./App.module.scss";
import styles from "./DemoSettingsPage.module.scss";

// The "Demo settings" page (Daniel, 2026-11-12) — a DEMO TOOL, not product UI,
// so no Figma draws it. It switches the service company's settings that have
// no UI of their own, and the rest of the Demo follows them.
//
// REORGANISED 2026-12-03 (Daniel: the one long form was "overloaded and hard
// to scan"). Built like production's Settings sidebar, with his adjustments:
//
// - DESKTOP: a SECOND bar next to the main sidebar (which stays, with "Demo
//   settings" active). Its header is the title "Demo settings" — no back
//   arrow. Its pages are grouped under section titles: Objects (Jobs,
//   Estimates, Invoices, Pricebook) and Workspace (Company, Members,
//   Accounting). The pages themselves are in `DemoSettingsSections`.
// - MOBILE: the Menu's "Demo settings" opens a LIST of the same pages; each
//   opens its own page with a back button.
// - TWO RESETS: "Reset all settings" at the bottom of the bar (every setting),
//   and "Reset to defaults" in a page's top bar (that page's settings only).
//
// The page is in the URL as the hash option `section` (#/demo-settings?section=
// jobs), so a reload stays on it and the back button works. Desktop with no
// section shows the first page; mobile with no section shows the list.
//
// Every change applies at once and is saved in this browser (see
// `CompanySettingsStore`).

/** Equal values, whatever order the keys were written in. */
const sortedJson = (value: unknown): string =>
  JSON.stringify(value ?? null, (_key, v) =>
    v != null && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)))
      : v,
  );

/** The page's settings as the database wrote them — `undefined` clears an optional one. */
const defaultsOf = (section: SettingsSection): Partial<CompanySettings> =>
  Object.fromEntries(
    section.keys.map((key) => [key, COMPANY_DEFAULTS[key] === undefined ? undefined : structuredClone(COMPANY_DEFAULTS[key])]),
  );

const isSectionDefault = (section: SettingsSection, settings: CompanySettings) =>
  section.keys.every((key) => sortedJson(settings[key]) === sortedJson(COMPANY_DEFAULTS[key]));

// ---- the settings bar ------------------------------------------------------

/**
 * The list of pages: the desktop bar's body and the mobile list page. The
 * same rows on both, like the main sidebar and the mobile Menu page.
 */
function SettingsNavList({
  activeId,
  onOpen,
  onResetAll,
}: {
  activeId?: SettingsSectionId;
  onOpen: (id: SettingsSectionId) => void;
  onResetAll: () => void;
}) {
  const { isDefault } = useCompanySettings();
  return (
    <div className={styles.navList}>
      <div className={styles.navGroups}>
        {SETTINGS_GROUPS.map((group) => (
          <div key={group.title} className={styles.navGroup}>
            <GroupLabel variant="secondary" label={group.title} />
            <div className={styles.navItems}>
              {group.sections.map((section) => (
                <SidebarNavItem
                  key={section.id}
                  icon={section.icon}
                  active={section.id === activeId}
                  onClick={() => onOpen(section.id)}
                >
                  {section.label}
                </SidebarNavItem>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className={styles.navItems}>
        <SidebarNavItem icon="arrow-rotate-left" isDisabled={isDefault} onClick={onResetAll}>
          Reset all settings
        </SidebarNavItem>
      </div>
    </div>
  );
}

// ---- the page --------------------------------------------------------------

export default function DemoSettingsPage({
  breakpoint = "auto",
  section: sectionParam,
  onNavigate,
  onOpenSection,
}: {
  breakpoint?: Breakpoint;
  /** The `section` option from the URL. */
  section?: string | null;
  onNavigate: (next: Page) => void;
  /** Opens a page — `undefined` goes back to the list (mobile). */
  onOpenSection: (id: SettingsSectionId | undefined) => void;
}) {
  const mobile = !useIsDesktop(breakpoint);
  const { settings, update, reset } = useCompanySettings();
  // Bumped by either reset, so every field drops its draft and re-reads the setting.
  const [generation, setGeneration] = useState(0);
  // The open tab of each page that has tabs (only Jobs so far). Kept while you
  // move between pages; not in the URL.
  const [openTabs, setOpenTabs] = useState<Partial<Record<SettingsSectionId, string>>>({});
  // An inner page of the open tab (Daniel, 2026-12-03: a status on the Jobs
  // Sub-statuses tab). It replaces the tabs bar with a back button; leaving
  // the tab or the page closes it.
  const [inner, setInner] = useState<string | undefined>(undefined);
  const openSection = (id: SettingsSectionId | undefined) => {
    setInner(undefined);
    onOpenSection(id);
  };

  // Desktop always shows a page; mobile shows the list until one is picked.
  const section = sectionById(sectionParam) ?? (mobile ? undefined : SETTINGS_SECTIONS[0]);

  const resetAll = () => {
    reset();
    setGeneration((n) => n + 1);
    toast({ type: "success", title: "All settings reset to defaults" });
  };

  const navList = <SettingsNavList activeId={section?.id} onOpen={openSection} onResetAll={resetAll} />;

  // ---- one page ----
  const pageView = (current: SettingsSection) => {
    const tabs = SECTION_TABS[current.id];
    const tab = tabs == null ? undefined : (openTabs[current.id] ?? tabs[0].value);
    const innerRow =
      current.id === "jobs" && tab === "subStatuses" ? SUB_STATUS_ROWS.find((row) => row.key === inner) : undefined;
    const resetButton = (
      <Button
        size="lg"
        variant="ghost"
        isDisabled={isSectionDefault(current, settings)}
        onClick={() => {
          update(defaultsOf(current));
          setGeneration((n) => n + 1);
          toast({ type: "success", title: `${current.label} settings reset to defaults` });
        }}
      >
        Reset to defaults
      </Button>
    );
    return (
      <>
        <TopBarNav className={appStyles.topBar} breakpoint={mobile ? "mobile" : "desktop"} actions={resetButton}>
          <TopBarNavLeftElements
            onBack={innerRow != null ? () => setInner(undefined) : mobile ? () => openSection(undefined) : undefined}
          >
            <TopBarNavTitle title={innerRow?.pageTitle ?? current.label} />
          </TopBarNavLeftElements>
        </TopBarNav>
        {tabs != null && innerRow == null && (
          // The job details page's section tabs bar (Daniel, 2026-12-03): its
          // own 60px bar under the top bar, underlined tabs in a plain
          // horizontal scroller, an inset --gray-a4 bottom line.
          <div className={styles.sectionTabs}>
            <div className={styles.sectionTabsScroller}>
              <div className={styles.sectionTabsInner}>
                <TabGroup
                  variant="underlined"
                  value={tab}
                  onChange={(next) => {
                    setInner(undefined);
                    setOpenTabs((open) => ({ ...open, [current.id]: next }));
                  }}
                >
                  {tabs.map((item) => (
                    <TabItem key={item.value} value={item.value}>
                      {item.label}
                    </TabItem>
                  ))}
                </TabGroup>
              </div>
            </div>
          </div>
        )}
        <div className={styles.scroll}>
          <div className={styles.column}>
            <SettingsSectionForm
              key={`${current.id}-${generation}`}
              id={current.id}
              mobile={mobile}
              tab={tab}
              inner={innerRow?.key}
              onOpenInner={setInner}
            />
          </div>
        </div>
      </>
    );
  };

  const banner = (
    <AlertBanner status="info" orientation="vertical">
      These settings change the service company for the whole Demo. They are saved in this browser only.
    </AlertBanner>
  );

  if (mobile) {
    return (
      <div className={appStyles.mobile}>
        {section != null ? (
          pageView(section)
        ) : (
          <>
            <TopBarNav className={appStyles.topBar} breakpoint="mobile">
              <TopBarNavLeftElements>
                <TopBarNavTitle title="Demo settings" />
              </TopBarNavLeftElements>
            </TopBarNav>
            <div className={styles.mobileList}>
              {banner}
              {navList}
            </div>
          </>
        )}
        <AppBottomBar page="settings" onNavigate={onNavigate} />
      </div>
    );
  }

  return (
    <>
      <nav className={styles.bar} aria-label="Demo settings">
        <TopBarNav className={appStyles.topBar} breakpoint="desktop">
          <TopBarNavLeftElements>
            <TopBarNavTitle title="Demo settings" />
          </TopBarNavLeftElements>
        </TopBarNav>
        <div className={styles.barScroll}>
          {navList}
        </div>
      </nav>
      <div className={appStyles.workArea}>{section != null && pageView(section)}</div>
    </>
  );
}
