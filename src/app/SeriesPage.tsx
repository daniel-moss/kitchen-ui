import { useCallback, useDeferredValue, useMemo, useState } from "react";
import { createPortal } from "react-dom";

import TabGroup from "../components/Tabs/TabGroup";
import TabItem from "../components/Tabs/TabItem";
import TopBarNav from "../components/TopBarNav/TopBarNav";
import TopBarNavLeftElements from "../components/TopBarNav/TopBarNavLeftElements";
import TopBarNavRightElements from "../components/TopBarNav/TopBarNavRightElements";
import TopBarNavTitle from "../components/TopBarNav/TopBarNavTitle";
import TopBarView from "../components/TopBarView/TopBarView";
import ViewMenuModule from "../modules/ViewMenu/ViewMenu";
import { ViewMenuColumnsState, ViewMenuView } from "../modules/ViewMenu/ViewMenu.types";
import useIsDesktop, { Breakpoint } from "../hooks/useIsDesktop";
import { noop } from "../stories/helpers";

import { canCreate } from "./shell/access";
import { AppBottomBar, Page, useAnchoredCard, useSingleAxisScroll } from "./shell/appShell";
import { SERIES_FILTERS } from "./seriesFilters";
import {
  SeriesTable,
  SortColumn,
  TABLE_COLUMNS,
  TableSort,
  VIEW_ATTRIBUTES,
  VIEW_COLUMNS,
  sortDefault,
  sortSeries,
} from "./seriesTable";
import { FilterSelection, activeFilterCount, applyFilters } from "./filterDefs";
import { FilterBar, FiltersDrawer, FiltersMenuCard } from "./filterUI";
import { SERIES_ROWS, SeriesRow, clientOf, isClosed, locationOf, seriesTypeLabel } from "./seriesData";
import { SERIES_NOUN, locationAddress } from "./listData";
import { HiddenCounts, HiddenDataBar, NoObjectsExist, NoObjectsMatch, NoSearchResults } from "./viewStates";

import styles from "./App.module.scss";

// The SERIES list page — added 2026-09-14 (Daniel: "Investigate 'Job series'
// list on the 'roopairs-api'... Check out my designs for 'Series' filters"),
// against his Series Figma page (14759-72314). The same shell as the other
// four pages, with the VIEWS and FILTERS read off the Figma page and the
// TABLE off production (JobSeriesTableView + defaultTableViewConfig's
// job_series_table__*):
//
//   BRANCH tabs   Open · Closed — production's phases, and here the phase is
//                 DERIVED: a series is closed when its END has passed
//                 (production `is_closed`), open when it has no end or the
//                 end is still ahead. There is no status, no locked filter
//                 and no Status filter anywhere on this list.
//   VIEW tabs     One "All" per phase — the Figma Views section (14759-74109)
//                 and production's TableViewTabs alike.
//   Table         production's column set — no ID column, NOTHING pinned,
//                 Recurrence as a sentence (formatRecurrence). "Series
//                 start" / "Series end" / "Created at" head the columns
//                 production calls "Recurrence Start" / "Recurrence End" /
//                 "Created At" — the filter names. See seriesTable.tsx.
//   View menu     the shared module, fully functional; Cards disabled like
//                 the other pages.
//   Filters       NINE of the menu node's ten rows — Recurrence is NOT
//                 built (Daniel is undecided; a proposal is with him). See
//                 seriesFilters.tsx.

// ---- the view bar's tabs ---------------------------------------------------

interface SeriesBranch {
  id: "open" | "closed";
  label: string;
  tabs: { id: string; label: string }[];
}

// The Views section (14759-74109): All Open "All open series are listed" ·
// All Closed "All closed series are listed". Nothing locks anything.
const BRANCHES: SeriesBranch[] = [
  { id: "open", label: "Open", tabs: [{ id: "all", label: "All open" }] },
  { id: "closed", label: "Closed", tabs: [{ id: "closedAll", label: "All closed" }] },
];

type SeriesPhase = SeriesBranch["id"];

const branchById = (id: SeriesPhase) => BRANCHES.find((b) => b.id === id) ?? BRANCHES[0]!;

// A branch's ROWS — the list's pipeline starts here.
const branchRows = (branch: SeriesPhase) => SERIES_ROWS.filter((series) => isClosed(series) === (branch === "closed"));

// The tab counter is what the view SHOWS (Daniel, 2026-10-26 — it was the
// view's total before): its rows after its own filters and its own search.
// A view owns those, so changing them moves that view's counter only. The
// page counts (`viewCounts`); see JobsPage.tsx.
const branchViews = (branch: SeriesPhase, counts: Record<string, number>) =>
  branchById(branch).tabs.map((item) => ({
    value: item.id,
    label: item.label,
    count: counts[item.id] ?? 0,
  }));

// ---- the list top bar ------------------------------------------------------

// The Jobs page's TopBar family. The title is a label only — Requests / Jobs /
// Series are reached from the sidebar and the mobile menu page, not from the
// title (TopBarNav rebuild, 2026-10-01).
const SeriesTopBar = ({
  mobile = false,
  branch,
  onBranchChange,
}: {
  mobile?: boolean;
  branch: SeriesPhase;
  onBranchChange: (next: SeriesPhase) => void;
}) => (
  <TopBarNav
    className={styles.topBar}
    breakpoint={mobile ? "mobile" : "desktop"}
    actions={
      <TopBarNavRightElements
        onSearch={mobile ? undefined : noop}
        onCreate={canCreate("jobs") ? noop : undefined}
        breakpoint={mobile ? "mobile" : "desktop"}
      />
    }
    tabs={
      <TabGroup
        variant="pill"
        value={branch}
        onChange={(next) => onBranchChange(next as SeriesPhase)}
        aria-label="Open or closed series"
      >
        {BRANCHES.map((entry) => (
          <TabItem key={entry.id} value={entry.id}>
            {entry.label}
          </TabItem>
        ))}
      </TabGroup>
    }
  >
    <TopBarNavLeftElements>
      <TopBarNavTitle title="Series" />
    </TopBarNavLeftElements>
  </TopBarNav>
);

// ---- the View menu (the shared module) --------------------------------------

/** Everything the View menu edits, kept PER VIEW like on the other pages. */
interface ViewSettings {
  view: ViewMenuView;
  columns: ViewMenuColumnsState;
  activeAttributes: string[];
}

const defaultViewSettings = (): ViewSettings => ({
  view: "table",
  // The production default: NOTHING pinned — the one list whose table
  // freezes no column — and nothing hidden.
  columns: {
    pinned: [],
    unpinned: TABLE_COLUMNS.map((def) => def.key),
    hidden: [],
  },
  activeAttributes: ["service", "client", "openJobs"],
});

const ALL_VIEWS = BRANCHES.flatMap((branch) => branch.tabs);

const DEFAULT_VIEW_SETTINGS: Record<string, ViewSettings> = Object.fromEntries(
  ALL_VIEWS.map((tab) => [tab.id, defaultViewSettings()] as const),
);

interface SeriesViewMenuProps {
  open: boolean;
  onClose: () => void;
  breakpoint: "desktop" | "mobile";
  settings: ViewSettings;
  onSettingsChange: (next: ViewSettings) => void;
  sort: TableSort;
  onSortChange: (next: TableSort) => void;
}

const SeriesViewMenu = ({ open, onClose, breakpoint, settings, onSettingsChange, sort, onSortChange }: SeriesViewMenuProps) => (
  <ViewMenuModule
    open={open}
    onClose={onClose}
    breakpoint={breakpoint}
    columns={VIEW_COLUMNS}
    columnsState={settings.columns}
    onColumnsStateChange={(columns) => onSettingsChange({ ...settings, columns })}
    sort={{ key: sort.column, ascending: sort.order === "ascending" }}
    onSortChange={(next) =>
      onSortChange({ column: next.key as SortColumn, order: next.ascending ? "ascending" : "descending" })
    }
    view={settings.view}
    onViewChange={(view) => onSettingsChange({ ...settings, view })}
    disabledViews={["cards"]}
    attributes={VIEW_ATTRIBUTES}
    activeAttributes={settings.activeAttributes}
    onActiveAttributesChange={(activeAttributes) => onSettingsChange({ ...settings, activeAttributes })}
  />
);

// ---- the view bar ----------------------------------------------------------

interface ViewBarProps {
  branch: SeriesPhase;
  tab: string;
  onTabChange: (next: string) => void;
  /** Each view's tab counter, keyed by view id — see `branchViews`. */
  viewCounts: Record<string, number>;
  viewSettings: ViewSettings;
  onViewSettingsChange: (next: ViewSettings) => void;
  sort: TableSort;
  onSortChange: (next: TableSort) => void;
  search: string;
  onSearchChange: (next: string) => void;
  selection: FilterSelection;
  onSelectionChange: (next: FilterSelection) => void;
}

// DESKTOP: the View button opens the shared module in an anchored card, and
// Filters opens the shared menu — the other pages' wiring.
function DesktopViewBar({
  branch,
  tab,
  onTabChange,
  viewCounts,
  viewSettings,
  onViewSettingsChange,
  sort,
  onSortChange,
  search,
  onSearchChange,
  selection,
  onSelectionChange,
}: ViewBarProps) {
  const viewCard = useAnchoredCard("right", "[data-floating-list]");
  const filtersCard = useAnchoredCard("right", "[data-concept-filters-sub]");
  return (
    <>
      <TopBarView
        className={styles.viewBar}
        breakpoint="desktop"
        views={branchViews(branch, viewCounts)}
        view={tab}
        onViewChange={onTabChange}
        search={search}
        onSearchChange={onSearchChange}
        onFiltersClick={(e) => {
          filtersCard.anchorRef.current = e.currentTarget as unknown as HTMLDivElement;
          filtersCard.setOpen(!filtersCard.open);
        }}
        filtersPressed={filtersCard.open}
        onViewMenuClick={(e) => {
          viewCard.anchorRef.current = e.currentTarget as unknown as HTMLDivElement;
          viewCard.setOpen(!viewCard.open);
        }}
        viewMenuPressed={viewCard.open}
      />
      <FiltersMenuCard
        card={filtersCard}
        defs={SERIES_FILTERS}
        selection={selection}
        onSelectionChange={onSelectionChange}
      />
      {viewCard.pos != null &&
        createPortal(
          <div ref={viewCard.cardRef} className={styles.filtersSub} style={viewCard.pos}>
            <SeriesViewMenu
              open={viewCard.open}
              onClose={() => viewCard.setOpen(false)}
              breakpoint="desktop"
              settings={viewSettings}
              onSettingsChange={onViewSettingsChange}
              sort={sort}
              onSortChange={onSortChange}
            />
          </div>,
          document.body,
        )}
    </>
  );
}

// MOBILE: the View menu and the Filters both arrive as drawers. No view here
// ever locks a filter, so the Filters count is the user's own applications
// alone.
function MobileViewBar({
  branch,
  tab,
  onTabChange,
  viewCounts,
  viewSettings,
  onViewSettingsChange,
  sort,
  onSortChange,
  search,
  onSearchChange,
  selection,
  onSelectionChange,
}: ViewBarProps) {
  const [viewMenuOpen, setViewMenuOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  return (
    <>
      <TopBarView
        className={styles.viewBar}
        breakpoint="mobile"
        views={branchViews(branch, viewCounts)}
        view={tab}
        onViewChange={onTabChange}
        search={search}
        onSearchChange={onSearchChange}
        filtersCount={activeFilterCount(selection)}
        onFiltersClick={() => setFiltersOpen(true)}
        filtersPressed={filtersOpen}
        onViewMenuClick={() => setViewMenuOpen(true)}
        viewMenuPressed={viewMenuOpen}
      />
      <FiltersDrawer
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        defs={SERIES_FILTERS}
        selection={selection}
        onSelectionChange={onSelectionChange}
      />
      <SeriesViewMenu
        open={viewMenuOpen}
        onClose={() => setViewMenuOpen(false)}
        breakpoint="mobile"
        settings={viewSettings}
        onSettingsChange={onViewSettingsChange}
        sort={sort}
        onSortChange={onSortChange}
      />
    </>
  );
}

// ---- layouts ---------------------------------------------------------------

interface ShellProps {
  seriesRows: SeriesRow[];
  searchEmptied: boolean;
  search: string;
  onSearchChange: (next: string) => void;
  branch: SeriesPhase;
  onBranchChange: (next: SeriesPhase) => void;
  tab: string;
  onTabChange: (next: string) => void;
  /** Each view's tab counter, keyed by view id — see `branchViews`. */
  viewCounts: Record<string, number>;
  sort: TableSort;
  onSortChange: (column: string) => void;
  onSortSet: (next: TableSort) => void;
  viewSettings: ViewSettings;
  onViewSettingsChange: (next: ViewSettings) => void;
  selection: FilterSelection;
  onSelectionChange: (next: FilterSelection) => void;
  hidden: HiddenCounts;
  searchHidden: HiddenCounts;
  onNavigate: (next: Page) => void;
}

const DesktopShell = ({
  seriesRows,
  searchEmptied,
  search,
  onSearchChange,
  branch,
  onBranchChange,
  tab,
  onTabChange,
  viewCounts,
  sort,
  onSortChange,
  onSortSet,
  viewSettings,
  onViewSettingsChange,
  selection,
  onSelectionChange,
  hidden,
  searchHidden,
  onNavigate,
}: ShellProps) => (
  <div className={styles.workArea}>
    <SeriesTopBar branch={branch} onBranchChange={onBranchChange} />
    <DesktopViewBar
      branch={branch}
      tab={tab}
      onTabChange={onTabChange}
      viewCounts={viewCounts}
      viewSettings={viewSettings}
      onViewSettingsChange={onViewSettingsChange}
      sort={sort}
      onSortChange={onSortSet}
      search={search}
      onSearchChange={onSearchChange}
      selection={selection}
      onSelectionChange={onSelectionChange}
    />
    {/* Nothing here is ever locked — the bar renders only while the user has
        applied something. */}
    <FilterBar defs={SERIES_FILTERS} selection={selection} onSelectionChange={onSelectionChange} />
    <div className={styles.mainArea}>
      {seriesRows.length > 0 ? (
        <SeriesTable
          seriesRows={seriesRows}
          columnsState={viewSettings.columns}
          sort={sort}
          onSortChange={onSortChange}
        />
      ) : searchEmptied ? (
        <NoSearchResults
          noun={SERIES_NOUN}
          hidden={searchHidden}
          onClearFilters={() => onSelectionChange([])}
          onClearSearch={() => onSearchChange("")}
        />
      ) : hidden.filters > 0 ? (
        <NoObjectsMatch noun={SERIES_NOUN} hidden={hidden} onClearFilters={() => onSelectionChange([])} />
      ) : (
        <NoObjectsExist noun={SERIES_NOUN} />
      )}
    </div>
    {seriesRows.length > 0 && (
      <HiddenDataBar noun={SERIES_NOUN} hidden={hidden} onClearFilters={() => onSelectionChange([])} />
    )}
  </div>
);

const MobileShell = ({
  seriesRows,
  searchEmptied,
  search,
  onSearchChange,
  branch,
  onBranchChange,
  tab,
  onTabChange,
  viewCounts,
  sort,
  onSortChange,
  onSortSet,
  viewSettings,
  onViewSettingsChange,
  selection,
  onSelectionChange,
  hidden,
  searchHidden,
  onNavigate,
}: ShellProps) => {
  const tableRef = useSingleAxisScroll(true);
  return (
    <div className={styles.mobile}>
      <SeriesTopBar mobile branch={branch} onBranchChange={onBranchChange} />
      <MobileViewBar
        branch={branch}
        tab={tab}
        onTabChange={onTabChange}
        viewCounts={viewCounts}
        viewSettings={viewSettings}
        onViewSettingsChange={onViewSettingsChange}
        sort={sort}
        onSortChange={onSortSet}
        search={search}
        onSearchChange={onSearchChange}
        selection={selection}
        onSelectionChange={onSelectionChange}
      />
      <div className={styles.mainArea} ref={tableRef}>
        {seriesRows.length > 0 ? (
          <SeriesTable
            seriesRows={seriesRows}
            columnsState={viewSettings.columns}
            sort={sort}
            onSortChange={onSortChange}
            mobile
          />
        ) : searchEmptied ? (
          <NoSearchResults
            noun={SERIES_NOUN}
            hidden={searchHidden}
            onClearFilters={() => onSelectionChange([])}
            onClearSearch={() => onSearchChange("")}
          />
        ) : hidden.filters > 0 ? (
          <NoObjectsMatch noun={SERIES_NOUN} hidden={hidden} onClearFilters={() => onSelectionChange([])} />
        ) : (
          <NoObjectsExist noun={SERIES_NOUN} />
        )}
      </div>
      {seriesRows.length > 0 && (
        <HiddenDataBar noun={SERIES_NOUN} hidden={hidden} mobile onClearFilters={() => onSelectionChange([])} />
      )}
      <AppBottomBar page="series" onNavigate={onNavigate} />
    </div>
  );
};

/** One shared empty list, so an untouched view keeps the same reference. */
const EMPTY_SELECTION: FilterSelection = [];

// ---- the page --------------------------------------------------------------

// What the view bar's keyword search MATCHES — production's own field set
// (JobSeriesFilter.filter_keywords minus the job links, which the demo does
// not model): id, service name, client, location name + address, plus the
// type label. As a case-insensitive substring.
const searchHaystack = (series: SeriesRow) => {
  const location = locationOf(series);
  return [
    series.id,
    series.serviceName,
    clientOf(series).name,
    location.name ?? "",
    locationAddress(location),
    seriesTypeLabel(series),
  ]
    .join(" ")
    .toLowerCase();
};

export interface SeriesPageProps {
  /** Desktop / mobile shell. "auto" (default) follows the viewport. */
  breakpoint?: Breakpoint;
  /** The sidebar / bottom bar navigation — the page owner switches. */
  onNavigate: (next: Page) => void;
}

// A TAB IS A VIEW here too — one per branch, but the state shapes stay the
// other pages', so a second view slots in without rework.
const SeriesPage = ({ breakpoint = "auto", onNavigate }: SeriesPageProps) => {
  const isDesktop = useIsDesktop(breakpoint);
  const [branch, setBranch] = useState<SeriesPhase>("open");
  const [tabs, setTabs] = useState<Record<SeriesPhase, string>>({ open: "all", closed: "closedAll" });
  const tab = tabs[branch];
  const setTab = (next: string) => setTabs((current) => ({ ...current, [branch]: next }));

  const [sorts, setSorts] = useState<Record<string, TableSort>>({});
  const sort = sorts[tab] ?? sortDefault(branch);
  const changeSort = useCallback(
    (key: string) =>
      setSorts((current) => {
        const column = key as SortColumn;
        const active = current[tab] ?? sortDefault(branch);
        return {
          ...current,
          [tab]:
            active.column === column
              ? { column, order: active.order === "ascending" ? "descending" : "ascending" }
              : { column, order: "ascending" },
        };
      }),
    [tab, branch],
  );

  const [viewSettings, setViewSettings] = useState<Record<string, ViewSettings>>({});
  const settings = viewSettings[tab] ?? DEFAULT_VIEW_SETTINGS[tab]!;
  const setSettings = (next: ViewSettings) => setViewSettings((current) => ({ ...current, [tab]: next }));

  const [selections, setSelections] = useState<Record<string, FilterSelection>>({});
  const selection = selections[tab] ?? EMPTY_SELECTION;
  const setSelection = (next: FilterSelection) => setSelections((current) => ({ ...current, [tab]: next }));

  const [searches, setSearches] = useState<Record<string, string>>({});
  const search = searches[tab] ?? "";
  const setSearch = (next: string) => setSearches((current) => ({ ...current, [tab]: next }));

  const deferredSearch = useDeferredValue(search);

  // The pipeline in LAYERS — the other pages' order, minus the locked-status
  // layer nothing here has:
  //
  //   branch series (the DERIVED phase) → the USER's filters → the keyword
  //   search → the sort.
  const { seriesRows, searchEmptied, hidden, searchHidden } = useMemo(() => {
    const branchSeries = branchRows(branch);
    const filtered = applyFilters(branchSeries, SERIES_FILTERS, selection);
    const query = deferredSearch.trim().toLowerCase();
    const searched = query === "" ? filtered : filtered.filter((series) => searchHaystack(series).includes(query));
    let searchHidden: HiddenCounts = { filters: 0 };
    if (query !== "" && searched.length === 0) {
      const matchesQuery = (series: SeriesRow) => searchHaystack(series).includes(query);
      searchHidden = {
        filters: branchSeries.filter(matchesQuery).length - filtered.filter(matchesQuery).length,
      };
    }
    return {
      seriesRows: sortSeries(searched, sort),
      searchEmptied: query !== "" && searched.length === 0 && filtered.length > 0,
      hidden: { filters: branchSeries.length - filtered.length } satisfies HiddenCounts,
      searchHidden,
    };
  }, [branch, tab, deferredSearch, sort, selection]);

  // The TAB COUNTERS (Daniel, 2026-10-26): every view of the branch, run
  // through the table's layers with THAT view's own filters and search. The
  // current view reads the DEFERRED search, so its counter settles with the
  // table. See JobsPage.tsx.
  const viewCounts = useMemo(
    () =>
      Object.fromEntries(
        branchById(branch).tabs.map(({ id }) => {
          const filtered = applyFilters(branchRows(branch), SERIES_FILTERS, selections[id] ?? EMPTY_SELECTION);
          const query = (id === tab ? deferredSearch : (searches[id] ?? "")).trim().toLowerCase();
          return [id, query === "" ? filtered.length : filtered.filter((row) => searchHaystack(row).includes(query)).length];
        }),
      ),
    [branch, tab, selections, searches, deferredSearch],
  );

  const shellProps: ShellProps = {
    seriesRows,
    searchEmptied,
    search,
    onSearchChange: setSearch,
    branch,
    onBranchChange: setBranch,
    tab,
    onTabChange: setTab,
    viewCounts,
    sort,
    onSortChange: changeSort,
    onSortSet: (next: TableSort) => setSorts((current) => ({ ...current, [tab]: next })),
    viewSettings: settings,
    onViewSettingsChange: setSettings,
    selection,
    onSelectionChange: setSelection,
    hidden,
    searchHidden,
    onNavigate,
  };
  return isDesktop ? <DesktopShell {...shellProps} /> : <MobileShell {...shellProps} />;
};

export default SeriesPage;
