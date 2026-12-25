import { ReactNode, useEffect, useState } from "react";

import EmptyState from "../../components/EmptyState/EmptyState";
import SelectList from "../../components/SelectList/SelectList";
import SelectListHeader from "../../components/SelectList/SelectListHeader";
import SelectListItem from "../../components/SelectList/SelectListItem";
import SelectListItemGroup from "../../components/SelectList/SelectListItemGroup";

import { SelectPopover, SelectPopoverList } from "./selectPopover";

// The single-select "active / inactive" object list — the rule set the
// Select Lists Figma file documents for Locations (13031-14945), Clients
// (13031-15457) and Vendors (13031-18790). The thin wrappers
// (LocationsSelectList, ClientsSelectList) pass their rows; this file owns
// the states, so all of them behave the same:
//
//   1. Only ACTIVE options are shown and can be picked.
//   2. A search shows the matching active options ONLY. Inactive options show
//      only when NO active option matches — under a "No active <noun> match"
//      caption, disabled. Nothing at all matches → "No <noun> match".
//   3. With no active option at all, the inactive ones show without a search
//      bar, under "No active <noun>". Nothing at all → "No <noun>".
//   4. Without the create permission there is no footer, and the two "nothing
//      to pick" captions get ". Ask an admin to add a <thing>."
//
// It owns its query (a custom SelectListHeader), because the result depends
// on what the query matched — SelectList's own search cannot express that.

export interface ActiveInactiveOption {
  id: string;
  label: ReactNode;
  caption?: ReactNode;
  avatar: ReactNode;
  /** What the search matches. */
  searchText: string;
  /** The row's right column (the pricebook lists' price + "Cost: …"). */
  rightTitle?: ReactNode;
  rightCaption?: ReactNode;
}

export interface ActiveInactiveGroup {
  key: string;
  /** An inactive group is never pickable (rule 2–3). */
  isActive: boolean;
  /** The group header (a GroupLabel). None = an unlabelled group. */
  label?: ReactNode;
  /** Already sorted. */
  options: ActiveInactiveOption[];
}

export type ActiveInactivePresentation =
  /** Opened from a field: inline card on desktop, drawer on mobile. */
  | { kind: "popover"; pop: SelectPopover }
  /** Opened from a button or another list: dialog on desktop, drawer on mobile. */
  | { kind: "dialog"; open: boolean; onClose: () => void };

export interface ActiveInactiveListProps {
  presentation: ActiveInactivePresentation;
  mobile: boolean;
  title: string;
  caption?: string;
  searchPlaceholder: string;
  /** The plural noun the captions use — "locations", "clients". */
  noun: string;
  /** Appended to "No <noun>" / "No active <noun>" without the create permission. */
  noPermissionSuffix: string;
  groups: ActiveInactiveGroup[];
  selectedId?: string;
  onPick: (id: string) => void;
  /** The create footer. Undefined = the user cannot create (rule 4). */
  footer?: ReactNode;
  /**
   * The search bar shows only with MORE than this many active options (the
   * Labor rates list: "Only shown when there are more than 8 items"). Unset =
   * whenever there is an active option.
   */
  searchAbove?: number;
}

export default function ActiveInactiveList({
  presentation,
  mobile,
  title,
  caption,
  searchPlaceholder,
  noun,
  noPermissionSuffix,
  groups,
  selectedId,
  onPick,
  footer,
  searchAbove,
}: ActiveInactiveListProps) {
  const open = presentation.kind === "popover" ? presentation.pop.open : presentation.open;
  const close = presentation.kind === "popover" ? presentation.pop.close : presentation.onClose;

  const [query, setQuery] = useState("");
  useEffect(() => {
    if (open) setQuery("");
  }, [open]);

  const q = query.trim().toLowerCase();
  const filled = (list: ActiveInactiveGroup[]) => list.filter((group) => group.options.length > 0);
  const hits = (list: ActiveInactiveGroup[]) =>
    filled(list.map((group) => ({ ...group, options: group.options.filter((o) => o.searchText.toLowerCase().includes(q)) })));

  const activeGroups = filled(groups.filter((group) => group.isActive));
  const inactiveGroups = filled(groups.filter((group) => !group.isActive));
  const hasActive = activeGroups.length > 0;
  const suffix = footer == null ? noPermissionSuffix : "";

  const renderGroups = (list: ActiveInactiveGroup[]) =>
    list.map((group, index) => (
      <SelectListItemGroup key={group.key} label={group.label} divider={index < list.length - 1}>
        {group.options.map((option) => (
          <SelectListItem
            key={option.id}
            variant="object"
            label={option.label}
            caption={option.caption}
            avatar={option.avatar}
            rightTitle={option.rightTitle}
            rightCaption={option.rightCaption}
            disabled={!group.isActive}
            selected={option.id === selectedId}
            onClick={
              group.isActive
                ? () => {
                    onPick(option.id);
                    close();
                  }
                : undefined
            }
          />
        ))}
      </SelectListItemGroup>
    ));

  // A caption group above the inactive groups ("No active locations").
  const captionGroup = (text: string) => (
    <SelectListItemGroup key="caption" divider>
      <EmptyState caption={text} />
    </SelectListItemGroup>
  );

  let body: ReactNode = null;
  // A list with NOTHING to show draws its caption centred, like every
  // SelectList's no-match state.
  let onlyCaption: string | undefined;
  if (!hasActive) {
    if (inactiveGroups.length === 0) onlyCaption = `No ${noun}${suffix}`;
    else body = [captionGroup(`No active ${noun}${suffix}`), ...renderGroups(inactiveGroups)];
  } else if (q === "") {
    body = renderGroups(activeGroups);
  } else {
    const activeHits = hits(activeGroups);
    const inactiveHits = hits(inactiveGroups);
    if (activeHits.length > 0) body = renderGroups(activeHits);
    else if (inactiveHits.length > 0) body = [captionGroup(`No active ${noun} match`), ...renderGroups(inactiveHits)];
    else onlyCaption = `No ${noun} match`;
  }

  const activeCount = activeGroups.reduce((sum, group) => sum + group.options.length, 0);
  const searchable = hasActive && (searchAbove == null || activeCount > searchAbove);
  const header = searchable ? (
    <SelectListHeader
      value={query}
      onChange={(event) => setQuery(event.target.value)}
      onClear={() => setQuery("")}
      placeholder={searchPlaceholder}
    />
  ) : undefined;

  const shared = {
    title,
    caption,
    header,
    footer,
    state: onlyCaption != null ? ("noResults" as const) : ("default" as const),
    noResultsState: onlyCaption != null ? <EmptyState caption={onlyCaption} /> : undefined,
  };
  const children = body ?? <SelectListItemGroup divider={false}>{null}</SelectListItemGroup>;

  return presentation.kind === "popover" ? (
    <SelectPopoverList pop={presentation.pop} mobile={mobile} {...shared}>
      {children}
    </SelectPopoverList>
  ) : (
    <SelectList
      variant={mobile ? "drawer" : "dialog"}
      breakpoint={mobile ? "mobile" : "desktop"}
      open={presentation.open}
      onClose={presentation.onClose}
      {...shared}
    >
      {children}
    </SelectList>
  );
}
