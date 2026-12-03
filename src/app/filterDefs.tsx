import { ReactNode } from "react";

import { IconPack } from "../components/Icon/Icon.types";

import { formatDuration } from "./listData";

// Filters — what a FILTER IS. The types every registry is written in, the
// value model behind an application, and the pure helpers that apply, count
// and describe one. No registry and no UI: this module knows nothing about
// jobs, estimates or the Filters menu.
//
// The 2026-09-11 re-organisation emptied it out, onto Daniel's Figma split:
//   - the KINDS' predicates and their Custom dialogs → filterKinds.tsx
//     ("Filter Functionality", 14267-23297);
//   - the seven filters that are the same on every object →
//     filterTemplates.tsx ("Filter Template", 14267-23337);
//   - the JOBS registry → jobsFilters.tsx, the ESTIMATES one →
//     estimateFilters.tsx (the per-object pages);
//   - the menu, the lists, the chips and the bar → filterUI.tsx
//     ("The Shell", 14199-63395).
//
// Each entry owns three things, so a parameter is mapped in exactly one place:
//   - how the row looks in the menu (label + icon, read off the node);
//   - its OPTIONS (for most filters the option list IS the data — clients,
//     locations, labels, techs, services);
//   - `matches`, the single predicate used BOTH to filter the table and to count
//     the jobs behind each option. One function, so a count can never disagree
//     with what applying the filter actually does.
//
// EVERY filter is designed and DOCUMENTED now (2026-09-03): Freeform
// (14100-36446 — RENAMED from Address 2026-09-16; the Address and Billing
// address FILTERS built on it are 14947-21952 / 14947-34564, in
// filterTemplates), Assignee (13902-21570), Client (13934-13189), Date received
// (13903-25906), Duration (13874-10420), Labels (13999-17090), Last modified
// (14100-40610), Location (14101-44921), Priority (13874-9043), Scheduled for
// (14101-46526), Service (14101-46745), Source (14101-47385), Status
// (14101-47648), Status changed (14101-53614) and Type (14101-53833). The
// invented bucket lists and the prototype-local list header are gone with the
// last of them.

export type FilterId =
  | "address"
  | "amount"
  | "amountDue"
  | "assignees"
  | "associatedEstimates"
  | "associatedInvoices"
  | "associatedJobs"
  | "availableCredit"
  | "billsTo"
  | "billsVia"
  | "client"
  | "commitments"
  | "cost"
  | "createdAt"
  | "creditLimit"
  | "currentPOs"
  | "discount"
  | "received"
  | "downPayment"
  | "dueDate"
  | "duration"
  | "estArrival"
  | "estimateExpiration"
  | "expires"
  | "industry"
  | "inventory"
  | "issued"
  | "items"
  | "labels"
  | "lastModified"
  | "location"
  | "locations"
  | "manufacturer"
  | "openJobs"
  | "outstandingBalance"
  | "partNumber"
  | "payables"
  | "paymentTerms"
  | "price"
  | "priority"
  | "rate"
  | "recurrence"
  | "scheduledFor"
  | "seen"
  | "seriesEnd"
  | "seriesStart"
  | "service"
  | "shippingCarrier"
  | "shippingMethod"
  | "source"
  | "status"
  | "statusChanged"
  | "stock"
  | "subtype"
  | "taxRate"
  | "taxability"
  | "total"
  | "type"
  | "unitType"
  | "vendor";

export interface FilterOption {
  id: string;
  label: string;
  /** SelectListItem's left slot — an Icon or a 20px (xs) avatar. */
  slotLeft?: ReactNode;
  /**
   * OBJECT rows only (see `FilterDef.objectRows`): the second line, under the
   * title. Location puts the site's NAME here and its address in `label`.
   */
  caption?: ReactNode;
  /**
   * OBJECT rows only: what the caption reads when this option HAS no value for
   * it — the DS row's standard empty behaviour, dimmed to --text-placeholder
   * (see `SelectListItem.captionPlaceholder` and the ListItem Template copy
   * doc, 27171-15212). Location uses it for the sites with no name of their own.
   */
  captionPlaceholder?: ReactNode;
  /** OBJECT rows only: the mandatory xl (36px) avatar on the left. */
  avatar?: ReactNode;
  /**
   * Which of `FilterDef.groups` this row sits under. Only a GROUPED filter sets
   * it — Location, whose rows are gathered by client (Figma node 13986-51038).
   */
  groupId?: string;
  /**
   * What the SEARCH matches, INSTEAD of the label — the same meaning the DS
   * `SelectListItem.searchText` has, so the two searches (this module's, for a
   * list opened from the Filters menu, and SelectList's built-in one, for a list
   * opened from a chip) agree. Include the label in it.
   *
   * Location needs it: the grouping moved the client's name OUT of the row and
   * into the header, and someone typing "Wildwood" still expects that client's
   * sites. FLAGGED — that consequence is mine, not drawn in the node.
   */
  searchText?: string;
}

/**
 * One filter. Generic over the ROW it tests (2026-09-11, when the Estimates
 * list gained filters): everything about a filter except its predicate — the
 * label, the icon, the options, the conditions, the whole UI — is the same
 * whatever the list holds, so only `matches` needs to know the row type.
 *
 * There is no default row type on purpose. It used to default to `Job`, which
 * meant this module — the one that defines what a filter IS — had to import a
 * jobs type. A registry names its own row.
 */
export interface FilterDef<TRow> {
  id: FilterId;
  /** The menu row's label, and the sub-list's title on mobile. */
  label: string;
  /** The menu row's icon, read off the node. */
  icon: string;
  pack?: IconPack;
  /**
   * Turn the icon, in degrees. NO registry sets it today — the Jobs Status
   * filter was the only one, and its 180° went on 2026-09-12 (Daniel: "the
   * status icon should not have rotation"). Kept because a def's icon is
   * whatever its node draws, and the DS `Icon` takes the prop.
   */
  rotate?: number;
  options: FilterOption[];
  /**
   * Give this filter's option list a search field, with this placeholder
   * (Figma section 13902-21570 — Assignee is the first filter to get one;
   * Client follows in 13902-23431). Left unset, the list has no search.
   */
  searchPlaceholder?: string;
  /**
   * Build this filter's option-list header from the DS `SelectListHeader` —
   * the `chipGroup + search` variant when the filter HAS a search (the
   * condition chips in a real ChipGroup over the real 40px SearchField bar),
   * the CHIPS-ONLY variant when it does not (a 16px-padded row of chips, 65px
   * in all). Either way the closing Divider is the component's own.
   *
   * Since the documented sections (2026-09-03) EVERY filter with a list is on
   * it, so the old prototype-local chips block is gone from filterUI.tsx.
   */
  dsHeader?: boolean;
  /**
   * Drop the "N jobs" count from every option row. Since the documented
   * sections (2026-09-03) EVERY options filter is drawn without counts, so
   * every one is on it.
   */
  hideCounts?: boolean;
  /**
   * Draw this filter's rows as the DS SelectListItem's OBJECT variant — the
   * 60px row with an xl avatar, a Medium title and a caption under it — instead
   * of the default 36px text row. Only Location, since its 2026-09-11 redesign
   * (node 14101-44923): its rows carry the address as the title and the site's
   * name below it, which no single line could hold without truncating.
   */
  objectRows?: boolean;
  /**
   * Split this filter's option list into GROUPS with a `secondary` GroupLabel
   * over each (Figma node 13986-51038). The order here is the order on screen;
   * each option names its group through `FilterOption.groupId`, and a group with
   * nothing left in it after a search simply does not render.
   *
   * Only Location is grouped — its rows belong to a client, and without the
   * client above them "Downtown" and "Airport" say nothing.
   */
  groups?: { id: string; label: string; slotLeft?: ReactNode }[];
  // (`listMinWidth` — the per-filter "Min Width" pin, which only Location
  // carried at 384 — is GONE since 2026-09-11: its node now pins the same 208
  // every other list does, so ONE floor serves them all. See LIST_MIN_WIDTH in
  // filterUI.tsx.)
  /**
   * Let the search take focus as the list OPENS, on touch devices too — the
   * mobile nodes draw the drawer with the caret in the field and the keyboard
   * already up. The DS default is the opposite (Daniel, 2026-07-29: focusing
   * inside the tap makes iOS throw the keyboard over half the list), so this is
   * a per-filter opt-in — and every filter that HAS a search is on it
   * (Assignee, Client, Labels, Location, Service, Source, Status: each mobile
   * node draws the keyboard up).
   */
  autoFocusSearch?: boolean;
  /**
   * The noun the chip uses once more than one option is picked — "N priorities",
   * "3 clients" (Figma node 13855-21840). Only those two are in the node; the
   * rest follow the same shape. FLAGGED.
   */
  noun: { one: string; many: string };
  /**
   * What KIND of value this filter holds (Figma section 13903-25906 introduced
   * the second one, 13874-10420 the third):
   *   "options"  — the default. Several ticked options, combined with OR.
   *   "date"     — ONE relative preset ("1 week ago") or ONE custom date /
   *                date range. Single-select, so its list has no checkboxes, no
   *                counts and no search, and it ends in a "Custom" row.
   *   "duration" — ONE length of time: a preset ("2 hours") or a custom
   *                hr + min value, measured over / under / is / within. Built
   *                exactly like a date filter — single-select list, condition
   *                chips in the header, a "Custom..." row in the footer.
   *   "money"    — ONE amount of money, and the duration's twin in every way
   *                that is not the unit (Figma section 14299-49183, the "Money"
   *                kind, 2026-09-12): the same four measures, the same list, the
   *                same Custom dialog with a "$" field instead of hr + min. Both
   *                store an `AmountValue`.
   *   "count"    — ONE plain number of objects, the FOURTH amount kind
   *                (2026-09-14, the Series list's "Open jobs" — its section's
   *                annotation links the shared Amount documentation
   *                13874-10420): the same machinery again with a bare number
   *                as the unit — no "$", no hr + min.
   *   "freeform" — one or more TYPED text fields (Figma section 14100-36446 —
   *                RENAMED from "Address" 2026-09-16: "This type is used for
   *                any freeform filters: address, name, etc. It does not
   *                define what inputs and how many the filter uses"). The
   *                KIND brings the behaviour — the dialog shell titled with
   *                the filter's name, the contains / does-not-contain pair,
   *                Apply gated until something is typed — and the DEF brings
   *                the fields (`freeformFields`). The only kind with NO
   *                option list: its row in the Filters menu opens the dialog
   *                itself, and so does the chip's value segment. The Address
   *                and Billing address filters are built on it
   *                (filterTemplates).
   */
  kind?: "options" | "date" | "duration" | "money" | "count" | "percent" | "discount" | "days" | "freeform";
  /**
   * FREEFORM only — the dialog's inputs, in order: the kind does not define
   * them, the filter does (the 2026-09-16 reorganisation). `half` marks a
   * field that shares a desktop row with the next half field (the Address
   * filters' State / Postal pair); mobile stacks everything.
   */
  freeformFields?: FreeformField[];
  /**
   * A FREEFORM filter that only asks "contains" (MFG, MFG part #, 2026-12-02):
   * the dialog draws no condition chips and the chip's operator is inert.
   */
  freeformContainsOnly?: boolean;
  /**
   * FREEFORM only — how the chip's value segment words the typed fields.
   * Unset = the filled fields joined ", " in `freeformFields` order; the
   * Address filters pass their own (state and postal join with a space).
   */
  freeformSummary?: (value: FreeformValue) => string;
  /**
   * Let the user choose how several ticked values combine — ALL of them or ANY
   * of them (Figma section 13984-38887). Only Labels is on it: a job carries a
   * SET of labels, so "has both Warranty and Compliance" and "has either" are
   * both real questions. Every other options filter holds ONE value per job
   * (a status, a client), where "all of" could never match anything.
   *
   * It seeds `FilterValue.match`, which is what `conditionChoices` reads.
   */
  matchMode?: boolean;
  /**
   * This OPTIONS filter holds ONE option at a time — the Type section's
   * annotation (desktop node 14101-53834, 2026-09-09): "Single-select filter.
   * Only one option might be selected at a time." Its rows are single-select
   * (no checkboxes; the picked row shows the right check), picking REPLACES
   * the pick and closes the list, and the mobile drawer has no Apply bar —
   * the pick is the decision, the same rule the date and duration lists
   * follow. Unlike those, there is no "Custom..." row behind it. Type, Seen
   * and the POs' three Associated filters are on it.
   */
  singleSelect?: boolean;
  /**
   * This filter has NO condition at all (2026-09-15, the POs' Associated
   * filters — their sections draw no is / is-not chips and their FilterChips
   * no condition box): the two options are each a COMPLETE answer and each
   * other's opposite ("is not None" would just be "Has any" again), so a
   * condition would only duplicate the list. The def leaves `dsHeader`
   * unset — no header chips — and this flag drops the chip's condition box,
   * the way a date WINDOW value does.
   */
  noConditions?: boolean;
  /**
   * WINDOW presets for a date filter — see `SCHEDULED_WINDOWS`. Set only on
   * Scheduled for; unset means the shared past-anchored `DATE_PRESETS` with
   * the after/before pair. A window-preset VALUE has no condition, which is
   * what drops the list's header chips and the chip's condition box.
   */
  dateWindows?: DateWindowPreset[];
  // (`exclusiveOptionId` is GONE since 2026-09-11 — Daniel: "remove the logic
  // of the single-selection only for 'No assignees' and 'No labels'. The user
  // should be able to select those options along with the rest". The absence
  // options are ordinary members of the set now; each filter's `matches` ORs
  // the absence in. FLAGGED: the rows still carry the old Figma annotation
  // "This option can only be used alone" on nodes 14143-63387 and 13999-17141.)
  /**
   * Does this job match this value? Reads `ids` for an options filter, `date`
   * for a date one and `duration` for a duration one. `negated` is NOT applied
   * here — `applyFilters` flips the result — which is exactly why every
   * condition pair has to be a true opposite ("after" / "before", "within" /
   * "outside"). A value carrying its own `compare` never flips (see
   * `withCondition`).
   */
  matches: (row: TRow, value: FilterValue) => boolean;
  /**
   * Is this row OUTSIDE this filter's answer altogether? A row that is excluded
   * matches neither half — `applyFilters` drops it before the flip, so it
   * appears under "after" and under "before" alike.
   *
   * Only date filters set it, for rows with NO date (Daniel, 2026-09-12): a job
   * whose status never changed cannot be "changed after Aug 1", and it is not
   * "changed before Aug 1" either — it is simply not part of that question. The
   * flip would otherwise list every dateless row under every negative
   * condition. The one exception lives inside `dateFilter`: an ABSENCE window
   * ("Not scheduled") is the value that asks for exactly those rows, so it is
   * never excluded.
   */
  excluded?: (row: TRow, value: FilterValue) => boolean;
  /**
   * What each option row shows in its `tag` — "13 jobs", "1 estimate" — keyed
   * by option id, when the filter shows tags at all (`hideCounts` turns them
   * off). A filter without tags leaves it unset.
   *
   * The REGISTRY supplies the whole STRING, not the number (changed
   * 2026-09-11). Only the registry knows which rows to count AND what they are
   * called, so this is what keeps the filter UI from ever having to know which
   * list it is filtering — it just prints what the def hands it.
   */
  optionTags?: () => Record<string, string>;
}

/**
 * A filter as the UI sees it. The menu, the option lists, the chips and the
 * filter bar never call `matches` — they only read a filter's chrome — so the
 * row type is none of their business, and every registry is assignable to
 * this (a predicate that accepts a Job also accepts `never`). It is what lets
 * one filter UI serve both the Jobs list and the Estimates list.
 */
export type AnyFilterDef = FilterDef<never>;

/**
 * A date filter's value (Figma section 13903-25906). Either a relative PRESET
 * ("1 week ago") or a CUSTOM date — never both (Daniel, 2026-08-18: picking one
 * clears the other).
 */
export interface DateValue {
  /** A DATE_PRESETS id, or null when a custom date is in use. */
  preset: string | null;
  /** Custom dates as ISO `yyyy-mm-dd`. `from` alone is a single custom date. */
  from: string | null;
  to: string | null;
  /**
   * How the custom date is MEASURED — the Custom dialog's second ChipGroup
   * (Figma nodes 13962-8889 / 13962-8893). Set only by that dialog; a preset
   * leaves it unused and keeps the after / before pair.
   *
   * Four choices do not fit `negated`, which is a boolean, so this is the
   * condition for such a value and `negated` is held at false — see
   * `conditionChoices` / `isConditionActive` / `withCondition`.
   */
  compare?: DateCompare;
  /**
   * Which timeframe the dialog was on. It decides how `from` / `to` are READ: a
   * day value is that exact day, a month value is the whole month its `from`
   * falls in, a year value the whole year. Missing means "day".
   */
  timeframe?: DateTimeframe;
}

/**
 * The Custom dialog's condition ChipGroup — FOUR choices since 2026-08-24, and
 * **DAY ONLY since 2026-10-02** (Daniel): a month or a year is already a range,
 * so it is measured one way and the chips are not drawn at all (Figma
 * 14098-25008 Month / 14098-28104 Year hold the timeframe control alone).
 * `within` REPLACED the "Range" toggle that used to sit next to the timeframe
 * chips — "it does the same thing as the Range toggle, just structured
 * differently" (Daniel) — so it is the one choice that reads BOTH `from` and
 * `to`, and `DateValue` no longer carries a `range` flag.
 *
 * `on` carries the single-period meaning: the day itself, or the whole month /
 * year its `from` falls in. It is STORED as `on` on every timeframe, but PRINTED
 * as "in" on a month or a year — see `dateCompareLabel` — and on those two it is
 * the ONLY measure a value can hold.
 */
export type DateCompare = "on" | "within" | "before" | "after";

/** The Custom dialog's top ChipGroup. All three are built. */
export type DateTimeframe = "day" | "month" | "year";

/**
 * The four measures, in the node's order — `after` first, and the dialog's
 * DEFAULT (Daniel, 2026-08-24: "'After' should be the first one and the default
 * one"). Read off the rebuilt Date received nodes, which agree across all three
 * timeframes: Day 13979-32841 (chips 13994-16100…16103), Month 13979-34143,
 * Year 13979-35147 — every one draws after / before / on|in / within with
 * `after` active.
 *
 * FLAGGED: the Last modified section (13986-45329) still draws the older
 * on / after / before / within. Both filters share this list, so both now follow
 * the Date received order.
 */
export const DATE_CONDITIONS: DateCompare[] = ["after", "before", "on", "within"];

/**
 * What a measure is CALLED. Two of the four are not printed as they are stored:
 *
 * - `within` reads **"range"** (Daniel, 2026-10-02). "within" takes a period or
 *   a duration in English ("within 3 days"), not two endpoints; "between" is
 *   the correct word but does not fit the mobile chip — the four chips share a
 *   343px row, which leaves 55.75px of text, and "between" measures 56.7.
 *   "range" measures 37.9. The AMOUNT filters keep "within": a quantity does
 *   fall *within* a span ("Est. duration within 1 h — 2 h").
 * - `on` reads **"in"** on a month or a year: a day is "on Jan 1", but a period
 *   is "in January 2027" / "in 2027" — the nodes print "in" on both (Month
 *   13994-16162's row, Year 13994-16160).
 *
 * The stored values stay `within` and `on`; this is copy only, so a value keeps
 * working when the timeframe changes under it.
 */
export const dateCompareLabel = (compare: DateCompare, timeframe: DateTimeframe = "day"): string => {
  if (compare === "within") return "range";
  return compare === "on" && timeframe !== "day" ? "in" : compare;
};

/** Is this value a RANGE? `within` is what says so — there is no separate flag. */
export const isDateRange = (date: DateValue) => date.compare === "within";

/**
 * One input of a FREEFORM filter (the 2026-09-16 reorganisation of section
 * 14100-36446): the KIND does not define what inputs and how many a filter
 * uses — the filter does, through `FilterDef.freeformFields`. The generic
 * documentation draws one labelled field; the Address filters declare five.
 */
export interface FreeformField {
  key: string;
  /**
   * The Input's label — the node's copy, with NO label condition on it (the
   * "(optional)" came off on 2026-09-16: every field of a freeform filter is
   * optional, so it said nothing). UNSET draws the field with NO header at
   * all, which is what a ONE-field freeform filter does: the dialog's title
   * already names what is being typed, so a label under it would only repeat
   * it (the Products list's MFG and MFG part # dialogs, 15339-34587 /
   * 15339-34950, both draw their Input with `header: false`).
   */
  label?: string;
  /** Shares a desktop row with the NEXT half field (Address: State + Postal). */
  half?: boolean;
}

/**
 * A freeform filter's value — what was typed into each of the def's fields,
 * keyed by `FreeformField.key`. Plain strings, never null: a blank field is
 * simply not part of the question — every field is optional, which is exactly
 * why no label says so.
 *
 * This kind has NO option list at all. There is nothing to choose from — the
 * values are free text — so the user types, and the row in the Filters menu
 * opens the dialog straight away.
 */
export type FreeformValue = Record<string, string>;

/** Every declared field, blank — the dialog's starting draft. */
export const emptyFreeform = (def: AnyFilterDef): FreeformValue =>
  Object.fromEntries((def.freeformFields ?? []).map((field) => [field.key, ""]));

/**
 * The chip's value segment, when the def brings no `freeformSummary` of its
 * own: the filled fields only, joined ", " in the def's field order.
 */
export function freeformSummary(def: AnyFilterDef, value: FreeformValue): string {
  if (def.freeformSummary != null) return def.freeformSummary(value);
  return (def.freeformFields ?? [])
    .map((field) => (value[field.key] ?? "").trim())
    .filter((part) => part !== "")
    .join(", ");
}

/**
 * A duration filter's value (Figma section 13874-10420, 2026-08-24). Either a
 * PRESET ("2 hours") or a custom length in MINUTES — never both, the same rule
 * the date filter follows.
 */
export interface AmountValue {
  /**
   * How the duration is measured — this filter's condition. Four choices do not
   * fit `negated`, which is a boolean, so this IS the condition and `negated` is
   * held at false (see `conditionChoices` / `isConditionActive` /
   * `withCondition`), exactly like a date's `compare`.
   */
  compare: AmountCompare;
  /** A DURATION_PRESETS id, or null when a custom duration is in use. */
  preset: string | null;
  /** The custom duration in MINUTES. `to` is the second end, `within` only. */
  from: number | null;
  to: number | null;
}

/**
 * The four measures. `over` / `under` / `is` compare against ONE value;
 * `within` needs both ends, so only the Custom dialog can produce it.
 *
 * The strings are the LABELS as well as the stored values — what the chip's
 * condition segment, its condition list and the dialog's chips all print.
 *
 * COPY SETTLED 2026-09-14: `at least` / `at most` / `is`, and the comparison is
 * INCLUSIVE with them — a job of exactly 2 hours matches "at least 2 hours" and
 * "at most 2 hours" as well as "is 2 hours". This replaced `over` / `under`
 * (Daniel: "let's change it to at least / at most"), which were strict and left
 * a job sitting exactly on the number out of both halves. The condition list
 * node 14100-37396 draws the new copy. Before that came `greater` / `less`,
 * comparatives that could not stand alone.
 */
export type AmountCompare = "at least" | "at most" | "is" | "within";

/**
 * The three the CHIP's condition list and the option list's header chips offer
 * (Figma nodes 13874-11407 and, documented, 14100-37396). `within` is
 * deliberately NOT here: it needs a second value, and only the Custom dialog
 * can collect one.
 *
 * A value that already holds `within` therefore has NO choices at all — see
 * `conditionChoices`, which returns the single "range" that makes the chip's
 * condition segment inert. The documented chip states it in words now
 * (14100-37994's annotation: "The 'Condition' box is not clickable when the
 * condition is set to 'within'"). The same rule a date RANGE follows.
 */
export const AMOUNT_CONDITIONS: AmountCompare[] = ["at least", "at most", "is"];

/** The Custom dialog's ChipGroup — the same three plus `within` (node 13923-24049). */
export const AMOUNT_DIALOG_CONDITIONS: AmountCompare[] = [...AMOUNT_CONDITIONS, "within"];

/**
 * What an amount measure is CALLED. Only `within` differs from its stored
 * value: it reads **"range"** (Daniel, 2026-10-03), which is what the rebuilt
 * nodes draw — the fourth chip on every amount filter's Custom dialog (Cost
 * 15056-60855, Total 14299-49210, Est. duration 14758-68026, Tax rate
 * 15368-50101 and the rest) and the chip's own inert operator box.
 *
 * This finishes the rename the TIMEFRAME filter started on 2026-10-02, where
 * `dateCompareLabel` began printing "range" for the same stored value. The
 * amount filters were deliberately left on "within" then, on the grounds that a
 * quantity does fall *within* a span; Daniel reversed it, because one operation
 * should not carry two words — a user reading "range" on a date filter and
 * "within" on an amount filter has to work out that they do the same thing.
 *
 * The stored value stays `within`, so this is copy only and no value in flight
 * has to change.
 */
export const amountCompareLabel = (compare: AmountCompare): string => (compare === "within" ? "range" : compare);

/**
 * An amount preset — one row of a duration, money or count list. `amount` is
 * in the kind's own unit: minutes for a duration, dollars for money, a plain
 * number for a count.
 */
export interface AmountPreset {
  id: string;
  label: string;
  amount: number;
  /**
   * A COMPLETE answer — the amount kinds' twin of a date WINDOW preset
   * (2026-09-14, the Open jobs "None" row): picking it means EXACTLY this
   * amount, the at least / at most / is condition does not apply to it, and
   * its chip renders WITHOUT the condition box ("Open jobs · None"). "At
   * least none" would mean everything and "at most none" the same as "is
   * none", which is why the conditions add nothing to it.
   */
  complete?: boolean;
  /**
   * A complete answer about ABSENCE — the row matches the rows whose field is
   * EMPTY, not zero (2026-09-16, the Clients list's "No credit limit": a
   * client with no limit configured is not a client with a $0 limit). Behaves
   * like `complete` everywhere else — no condition applies, the chip drops
   * its condition box — and `amount` is unused.
   */
  absent?: boolean;
}

/**
 * Every duration the DURATION lists can offer — since 2026-09-16 a UNION
 * table like the money one's: the four shared hour rows (13874-11407 — bare
 * labels, no icon, no count, SINGLE-select like the date presets) plus the
 * Labor list's leading ABSENT row (its own Est. duration section 15339-20649:
 * a pricebook item's `default_job_duration` is optional, so "No est.
 * duration" finds the items with nothing in the field). Which rows one list
 * SHOWS is its LADDER — `DURATION_LADDER` below for the Jobs list, whose
 * rows always have a duration (only a draft can miss one, the 2026-09-14
 * rule), so it never shows the absence row.
 */
export const DURATION_PRESETS: AmountPreset[] = [
  { id: "noDuration", label: "No est. duration", amount: 0, absent: true },
  { id: "1h", label: "1 hour", amount: 60 },
  { id: "2h", label: "2 hours", amount: 120 },
  { id: "3h", label: "3 hours", amount: 180 },
  { id: "4h", label: "4 hours", amount: 240 },
];

/**
 * The ladder the JOBS duration list shows — the four hour rows, exactly what
 * it offered before the union row arrived. The default `durationFilter`
 * ladder; the Labor list prepends its absence row.
 */
export const DURATION_LADDER: string[] = ["1h", "2h", "3h", "4h"];

/**
 * Every amount the MONEY lists can offer — since 2026-09-16 a UNION table
 * like the counts': the eight shared dollar rows (14297-48913, the Total
 * filter — bare labels, single-select, the money format the chip and the
 * Total column use) plus the Clients list's three leading rows. Which rows
 * one list SHOWS is its LADDER — `MONEY_LADDER` below for the plain-amount
 * filters; the Clients registry prepends its own leading row.
 *
 * The three leading rows are NOT the same answer: "No balance" and "No
 * credit" mean exactly ZERO (`complete` — the count filters' "None"), where
 * "No credit limit" means the field is EMPTY (`absent` — a client with no
 * limit configured is not a client with a $0 limit).
 */
export const MONEY_PRESETS: AmountPreset[] = [
  { id: "noLimit", label: "No credit limit", amount: 0, absent: true },
  { id: "noBalance", label: "No balance", amount: 0, complete: true },
  { id: "noCredit", label: "No credit", amount: 0, complete: true },
  { id: "100", label: "$100", amount: 100 },
  { id: "250", label: "$250", amount: 250 },
  { id: "200", label: "$200", amount: 200 },
  { id: "300", label: "$300", amount: 300 },
  { id: "400", label: "$400", amount: 400 },
  { id: "500", label: "$500", amount: 500 },
  { id: "1000", label: "$1,000", amount: 1000 },
  { id: "1500", label: "$1,500", amount: 1500 },
  { id: "2000", label: "$2,000", amount: 2000 },
  { id: "2500", label: "$2,500", amount: 2500 },
  { id: "3000", label: "$3,000", amount: 3000 },
  { id: "4000", label: "$4,000", amount: 4000 },
  { id: "5000", label: "$5,000", amount: 5000 },
  { id: "10000", label: "$10,000", amount: 10000 },
];

/**
 * The ladder most money lists SHOW — the eight dollar rows, exactly what
 * every money filter offered before the union rows arrived. The default
 * `moneyFilter` ladder; a list with a leading row of its own passes one
 * (the Clients list's three money filters).
 */
export const MONEY_LADDER: string[] = ["100", "250", "500", "1000", "1500", "2500", "5000", "10000"];

/**
 * Every count the COUNT lists can offer — the UNION table the machinery
 * RESOLVES against (the chip's copy, `amountOf`, the complete check). Which
 * rows one list SHOWS is the def's own LADDER — `COUNT_LADDER` below for
 * most, the Vendors list's denser Current POs ladder in vendorFilters
 * (2026-09-15, the first list whose node draws its own steps). Bare
 * numbers — the label IS the amount, and the chip prints the same plain
 * number (14767-79590 draws "Open jobs · at least · 5").
 *
 * "NONE" LEADS every ladder (Daniel, 2026-09-14: "'None' makes sense", and
 * his updated node draws it first) — the COMPLETE row, see
 * `AmountPreset.complete`: it asks the question the numbers cannot, "which
 * series have nothing in flight".
 */
export const COUNT_PRESETS: AmountPreset[] = [
  { id: "none", label: "None", amount: 0, complete: true },
  { id: "1", label: "1", amount: 1 },
  { id: "2", label: "2", amount: 2 },
  { id: "3", label: "3", amount: 3 },
  { id: "4", label: "4", amount: 4 },
  { id: "5", label: "5", amount: 5 },
  { id: "10", label: "10", amount: 10 },
  { id: "15", label: "15", amount: 15 },
  { id: "20", label: "20", amount: 20 },
  { id: "50", label: "50", amount: 50 },
];

/**
 * The ladder most count lists SHOW — Open jobs (14767-79588) and Items
 * (14854-31182) both draw None over 1 · 2 · 5 · 10 · 20 · 50. The default
 * `countFilter` ladder; a list whose node draws its own steps passes one
 * (Current POs, 14947-34881).
 */
export const COUNT_LADDER: string[] = ["none", "1", "2", "5", "10", "20", "50"];

/**
 * The PERCENT ladder — the Tax rates list's own filter (section 15368-50064,
 * 2026-09-16), and the FOURTH amount unit after duration, money and count.
 * The node's nine rows exactly: 0% · 1% · 2% · 3% · 4% · 5% · 10% · 15% ·
 * 20%, then "Custom...".
 *
 * "0%" is a plain numeric preset, NOT a `complete` one: a 0% tax rate is a
 * real rate a workspace writes ("Tax exempt" is one of the demo's four), so
 * "at least 0%" honestly means every rate. The Series list's "None" is the
 * other case — there, zero is the absence of anything in flight.
 */
export const PERCENT_PRESETS: AmountPreset[] = [
  { id: "0", label: "0%", amount: 0 },
  { id: "1", label: "1%", amount: 1 },
  { id: "2", label: "2%", amount: 2 },
  { id: "3", label: "3%", amount: 3 },
  { id: "4", label: "4%", amount: 4 },
  { id: "5", label: "5%", amount: 5 },
  { id: "10", label: "10%", amount: 10 },
  { id: "15", label: "15%", amount: 15 },
  { id: "20", label: "20%", amount: 20 },
];

/**
 * The DISCOUNT ladder — the Discounts list's own filter (section 15416-61777),
 * and the SIXTH amount unit. The node's ten rows, $100 through $5,000.
 *
 * The rows are written WITH the minus (Daniel, 2026-12-03, overriding the
 * 2026-09-16 no-minus rule): "−$100" … "−$5,000", the true MINUS SIGN U+2212,
 * matching the column. The comparison still runs on the MAGNITUDE — "at
 * least −$500" keeps meaning a discount of $500 or more — so the `amount` is
 * the size, and `discountFilter` reads the size off the row. Only the printed
 * copy carries the sign (labels here, the chip formatter, the "−$"
 * prefix in the Custom field).
 */
export const DISCOUNT_PRESETS: AmountPreset[] = [
  { id: "100", label: "−$100", amount: 100 },
  { id: "200", label: "−$200", amount: 200 },
  { id: "300", label: "−$300", amount: 300 },
  { id: "400", label: "−$400", amount: 400 },
  { id: "500", label: "−$500", amount: 500 },
  { id: "1000", label: "−$1,000", amount: 1000 },
  { id: "2000", label: "−$2,000", amount: 2000 },
  { id: "3000", label: "−$3,000", amount: 3000 },
  { id: "4000", label: "−$4,000", amount: 4000 },
  { id: "5000", label: "−$5,000", amount: 5000 },
];

/**
 * The DAYS ladder — the Clients list's two "Default" filters (Default
 * estimate expiration 14970-60678, Default payment terms 15047-67829; both
 * rebuilt as Amount filters 2026-12-02). The table is the union; each filter
 * shows its own ABSENT row first ("Company default …" — the client field is
 * empty, so the company setting applies) and then the shared steps.
 *
 * "Same day" (0) is a plain numeric preset, not a `complete` one: 0 days is a
 * real value a client can carry, like the Tax rates' "0%".
 */
export const DAYS_PRESETS: AmountPreset[] = [
  { id: "defaultExpiration", label: "Company default expiration", amount: 0, absent: true },
  { id: "defaultTerms", label: "Company default terms", amount: 0, absent: true },
  { id: "noTerms", label: "No payment terms", amount: 0, absent: true },
  { id: "0", label: "Same day", amount: 0 },
  { id: "7", label: "7 days", amount: 7 },
  { id: "14", label: "14 days", amount: 14 },
  { id: "21", label: "21 days", amount: 21 },
  { id: "30", label: "30 days", amount: 30 },
  { id: "45", label: "45 days", amount: 45 },
  { id: "60", label: "60 days", amount: 60 },
  { id: "90", label: "90 days", amount: 90 },
];
const DAYS_STEPS = ["0", "7", "14", "21", "30", "45", "60", "90"];
export const ESTIMATE_EXPIRATION_LADDER: string[] = ["defaultExpiration", ...DAYS_STEPS];
export const PAYMENT_TERMS_DAYS_LADDER: string[] = ["defaultTerms", ...DAYS_STEPS];
/** Payment terms on POs and Vendors (14944-4762): an empty field has no terms. */
export const VENDOR_TERMS_DAYS_LADDER: string[] = ["noTerms", ...DAYS_STEPS];

/** The pricebook money ladder — Cost, Price and Rate (15056-60848, 15339-3946, 15056-60150). */
export const PRICEBOOK_MONEY_LADDER: string[] = ["100", "200", "300", "400", "500", "1000", "2000", "3000", "4000", "5000"];

/** A custom number of days as the chip prints it: "Same day", "1 day", "15 days". */
export const formatDays = (days: number): string =>
  days === 0 ? "Same day" : days === 1 ? "1 day" : `${days} days`;

const AMOUNT_PRESETS_BY_KIND: Record<string, AmountPreset[]> = {
  duration: DURATION_PRESETS,
  money: MONEY_PRESETS,
  count: COUNT_PRESETS,
  percent: PERCENT_PRESETS,
  discount: DISCOUNT_PRESETS,
  days: DAYS_PRESETS,
};

/** This kind's preset table — duration's or money's. */
export const amountPresets = (kind: FilterDef<never>["kind"]) => AMOUNT_PRESETS_BY_KIND[kind ?? ""] ?? [];

/** The preset behind an id, within one kind's table — for the chip's copy. */
export const amountPreset = (kind: FilterDef<never>["kind"], id: string | null) =>
  id == null ? undefined : amountPresets(kind).find((preset) => preset.id === id);

/**
 * The number a value stands for, in the kind's own unit — its preset's, or its
 * own custom number.
 */
export const amountOf = (kind: FilterDef<never>["kind"], value: AmountValue): number | null =>
  value.preset != null ? (amountPreset(kind, value.preset)?.amount ?? null) : value.from;

/**
 * Does this value hold a COMPLETE amount preset ("None") — or an ABSENT one
 * ("No credit limit")? The chip drops its condition box for either — the
 * date WINDOW rule, applied to the amount kinds (see `AmountPreset.complete`
 * and `AmountPreset.absent`).
 */
export const isCompleteAmountValue = (def: AnyFilterDef, value: FilterValue): boolean => {
  if (value.amount == null) return false;
  const preset = amountPreset(def.kind, value.amount.preset);
  return preset?.complete === true || preset?.absent === true;
};

/**
 * A money amount as the chip and the lists print it: "$1,000" — US currency
 * with NO cents (every node draws whole dollars: 14297-48913's rows,
 * 14297-48920's chip). The TABLE's Total column keeps its own cents format
 * (`formatCurrency` in estimatesData) — a column of money is read down, where a
 * chip is read across.
 */
export const formatMoney = (dollars: number): string =>
  dollars.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

/**
 * A percent as the chips, the filter rows and the Tax rate COLUMN all print
 * it: "5%" / "8.63%" — the number followed by the sign, production's own
 * `NumericalDataCell type="percentage"` format. Trailing zeros are dropped,
 * so a whole rate never reads "8.00%"; unlike money there is one format for
 * both the chip and the column, because a rate is short either way.
 */
export const formatPercent = (percent: number): string => `${Number(percent.toFixed(3))}%`;

// A CUSTOM duration in the chip is the TABLE's own compact format — "1h 30m" /
// "1h" / "30m" — imported from jobsData (`formatDuration`), not written again
// here. The documented chip settled it (node 14100-37990's annotation: "Shown
// in the compact format. The hours and minutes are only shown if greater than
// 0"), which is exactly what that formatter does — so the chip and the Duration
// column can never spell one number two ways. The old chip spelling
// ("1h 30min") and the dialog-footer spelling ("1 hr 30 min", gone with the
// footer preview) are both retired with the documented section.

/**
 * The measures the CHIP's condition list offers for a custom date — the
 * dialog's four minus `within`, which needs a second date the chip's list
 * cannot collect. The same split the duration filter has (AMOUNT_CONDITIONS
 * vs AMOUNT_DIALOG_CONDITIONS); a value that already holds `within` gets no
 * choices at all, so its condition segment is inert.
 *
 * Figma node 13994-16309 draws exactly these three, in this order, and carries
 * the design annotation "No 'Within' Option" — so the exclusion is now written
 * on the node, not only inferred. Node 13994-16410 states the other half:
 * a range's condition segment is "Non-interactive".
 *
 * FLAGGED: the MOBILE twin (13994-16343) lists only after / before — no `on`.
 * Built with all three, because a value the dialog created as "on Jan 1" would
 * otherwise be unreachable from a phone.
 */
export const DATE_CHIP_CONDITIONS: DateCompare[] = ["after", "before", "on"];

/**
 * The years the Month grid and the Year list offer. The documented Timeframe
 * filter section settles the old flag with an annotation (node 14098-28104,
 * 2026-09-03): "Years from 1990 till '+10 years from the current one'". So the
 * floor is fixed at 1990 and the ceiling rolls with the clock.
 */
export const FIRST_YEAR = 1990;
export const YEARS_AFTER_TODAY = 10;

/**
 * One filter's state: the ticked option ids plus its CONDITION. `negated` is the
 * "is not" half of the condition menu (Figma nodes 13861-1837 / 13870-7296), and
 * the second half of every other pair as well.
 */
export interface FilterValue {
  ids: string[];
  negated: boolean;
  /** Date filters only. */
  date?: DateValue;
  /**
   * The two AMOUNT kinds — `duration` (minutes) and `money` (dollars). One
   * shape serves both: a number with a condition, or a preset instead. Only the
   * unit and the formatting differ, and those belong to the kind, not here (see
   * `AmountValue`).
   */
  amount?: AmountValue;
  /** FREEFORM filters only — keyed by the def's `freeformFields`. */
  freeform?: FreeformValue;
  /** Match-mode filters only (Labels) — see `MatchMode`. */
  match?: MatchMode;
}

/**
 * How several ticked values combine, on a filter that lets the user choose
 * (Figma section 13984-38887, 2026-08-24). Every OTHER options filter is fixed
 * at `any` — "Status is any of Draft, Active" — and never shows the choice.
 *
 * Present on a value = this filter HAS the choice, the same way `date` and
 * `duration` mark their kinds.
 *
 * With ONE value ticked the two are identical, so the condition collapses to
 * `include` / `do not include` and the mode is simply not shown. It is still
 * remembered, so ticking a second label brings back whichever was chosen.
 */
export type MatchMode = "all" | "any";

/**
 * ONE APPLICATION of a filter. A filter can be applied as many times as the user
 * likes (Daniel, 2026-08-18) — "Assignee is Lorne Riddle" and "Assignee is not
 * Amy Lowery" are two instances of the same filter, sitting side by side in the
 * bar — so each application carries its own `key` and its own condition.
 */
export interface FilterInstance extends FilterValue {
  /** Identifies this application; never reused, so React and the edits agree. */
  key: string;
  id: FilterId;
}

/** What the user has applied, in the order they added it. */
export type FilterSelection = FilterInstance[];

let keyCounter = 0;

/** A fresh, empty application of `def` — what opening a filter's list starts. */
export const newFilterInstance = (def: AnyFilterDef): FilterInstance => ({
  key: `filter-${++keyCounter}`,
  id: def.id,
  ids: [],
  negated: false,
  // No `compare` yet: a fresh date starts on the PRESET list, whose condition is
  // the after / before pair. The Custom dialog is what gives it a `compare`.
  date: def.kind === "date" ? { preset: null, from: null, to: null } : undefined,
  // "at least" is the condition a fresh AMOUNT opens on — a duration, a money
  // or a count value alike — the FIRST chip, drawn active in the list header
  // and in the Custom dialog (13874-11407 / 13923-24049 for the duration,
  // 14297-48913 / 14299-49211 for money, 14767-79588 / 14767-79595 for the
  // count).
  amount:
    def.kind === "duration" ||
    def.kind === "money" ||
    def.kind === "count" ||
    def.kind === "percent" ||
    def.kind === "discount" ||
    def.kind === "days"
      ? { compare: "at least", preset: null, from: null, to: null }
      : undefined,
  // The def's declared fields, blank. `negated` stays false, which is
  // "contains" — the first and default condition (node 13995-16953 draws it
  // checked).
  freeform: def.kind === "freeform" ? emptyFreeform(def) : undefined,
  // "all" is the mode a fresh Labels filter opens on — the documented condition
  // list (14101-43505) draws "include all of" selected, and the Empty header's
  // annotation marks "include" as the default condition. It stays unseen until
  // a second label is ticked.
  match: def.matchMode === true ? "all" : undefined,
});

/**
 * Has this application nothing to show yet? An options filter is empty with no
 * ticked options; a date one with no preset AND no custom date — and a RANGE
 * needs both ends, since "within Jan 1 — …" says nothing. A duration follows the
 * same shape, with `within` as its two-ended condition.
 */
export function isEmptyValue(value: FilterValue): boolean {
  // A FREEFORM value is empty until at least one field has been typed into.
  // Every field is optional on its own, so any ONE of them makes a real
  // question.
  const freeform = value.freeform;
  if (freeform != null) return Object.values(freeform).every((typed) => typed.trim() === "");
  const duration = value.amount;
  if (duration != null) {
    if (duration.preset != null) return false;
    if (duration.from == null) return true;
    return duration.compare === "within" && duration.to == null;
  }
  const date = value.date;
  if (date == null) return value.ids.length === 0;
  if (date.preset != null) return false;
  return isDateRange(date) ? date.from == null || date.to == null : date.from == null;
}

/**
 * Put an instance into the selection. A NEW application is added at the END, so
 * its chip appears last in the bar, right before the "plus" (Daniel,
 * 2026-08-23). One that is already there is replaced IN PLACE — editing a chip
 * must not make it jump to the end while the user is still working on it.
 *
 * An EMPTY instance is dropped instead — an empty chip would have nothing to
 * show in its value segment.
 */
export function upsertFilter(selection: FilterSelection, instance: FilterInstance): FilterSelection {
  if (isEmptyValue(instance)) return selection.filter((entry) => entry.key !== instance.key);
  const at = selection.findIndex((entry) => entry.key === instance.key);
  if (at === -1) return [...selection, instance];
  const next = [...selection];
  next[at] = instance;
  return next;
}

/** Drop one application (the chip's remove button). */
export const removeFilter = (selection: FilterSelection, key: string) =>
  selection.filter((entry) => entry.key !== key);

// ---- the date filter (Figma section 13903-25906) ---------------------------

/**
 * The seven relative dates the list offers, in the node's order. `days` is how
 * far back the moment sits from TODAY — the months and the year are the round
 * numbers the copy implies (30 / 90 / 180 / 365), not calendar arithmetic.
 */
export const DATE_PRESETS: { id: string; label: string; days: number }[] = [
  { id: "1d", label: "1 day ago", days: 1 },
  { id: "3d", label: "3 days ago", days: 3 },
  { id: "1w", label: "1 week ago", days: 7 },
  { id: "1m", label: "1 month ago", days: 30 },
  { id: "3m", label: "3 months ago", days: 90 },
  { id: "6m", label: "6 months ago", days: 180 },
  { id: "1y", label: "1 year ago", days: 365 },
];

/**
 * One WINDOW of days, as offsets from TODAY, both ends inclusive. An end left
 * unset is OPEN: "Past due" / "Expired" are `{ to: -1 }` — everything up to
 * yesterday, however far back it goes (Daniel, 2026-09-12; both lists gained
 * that row, nodes 14101-46526 and 14297-48370).
 */
export interface DateWindowPreset {
  id: string;
  label: string;
  /** Unset = no lower bound. */
  from?: number;
  /** Unset = no upper bound. */
  to?: number;
  /**
   * The row that stands for NO date at all — "Not scheduled" (2026-09-09). It
   * is the ONE window that matches an empty field, and it takes no bounds.
   * Daniel, 2026-09-12: it must match ONLY the jobs with nothing in the field,
   * which is why the past needed a row of its own rather than being folded in
   * here.
   */
  absent?: boolean;
}
const PRESET_BY_ID = new Map(DATE_PRESETS.map((preset) => [preset.id, preset]));

/** The shared past-anchored preset behind an id — the Timeframe kind's lookup. */
export const datePreset = (id: string | null) => (id == null ? undefined : PRESET_BY_ID.get(id));
/** A Date → ISO `yyyy-mm-dd`, in LOCAL time (never `toISOString`, which is UTC). */
export const isoOf = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
/**
 * "Jan 1, 2027" — a picked DAY, wherever one is shown: the Custom dialog's
 * footer next to Apply (Figma node 13962-8889) AND the chip (the
 * "FilterChip / No Range" and "FilterChip / Range" boards in Figma 14073-22059
 * both draw the year).
 *
 * The year ALWAYS shows. A filter date is often years back, and a bare
 * "Jan 1" leaves the reader guessing which year — the chip used to drop it,
 * which was the bug Daniel caught on 2026-09-25.
 */
export const formatFooterDate = (date: Date) =>
  date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

/**
 * "August 5, 2026" — the Custom dialog's DateFields on DESKTOP (Daniel,
 * 2026-08-23). The phone uses `formatFooterDate`'s short month instead, because
 * two fields share one row there.
 *
 * Both override the DS DateField's own default ("Wednesday, August 5", with the
 * year only when it is not the current one): a filter date is often years back,
 * so the year always shows, and the weekday adds nothing next to a calendar.
 */
export const formatLongDate = (date: Date) =>
  date.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

/**
 * "May 2027" — a MONTH value in the chip, with NO comma.
 *
 * THE RULE (Daniel, 2026-09-25): the comma appears only when a date carries
 * all THREE parts — day, month and year. So "Jan 1, 2027" takes one, while
 * "Jan 2027" and a bare "2027" do not. (An older node drew "May, 2027"; that
 * was the slip, and the Figma board now reads "Jan 2027" too.)
 */
export const formatMonthValue = (iso: string) => {
  const date = new Date(`${iso}T12:00:00`);
  return `${date.toLocaleDateString("en-US", { month: "short" })} ${date.getFullYear()}`;
};

/**
 * One end of a date value, in the copy its timeframe calls for. A DAY always
 * spells the year out — "Aug 5, 2026" alone and "Aug 5, 2026 — Aug 20, 2026"
 * as a range — because a filter date is often years back and a bare "Aug 5"
 * leaves the reader guessing. Single and range are the SAME format now
 * (Daniel, 2026-09-25; both FilterChip boards in Figma 14073-22059 draw the
 * year): the single day used to drop it, which was the bug.
 */
export const formatValueEnd = (date: DateValue, iso: string) => {
  if (date.timeframe === "year") return iso.slice(0, 4);
  if (date.timeframe === "month") return formatMonthValue(iso);
  return formatFooterDate(new Date(`${iso}T12:00:00`));
};

// ---- applying and counting -------------------------------------------------

/**
 * The jobs left after every ACTIVE filter is applied. Filters combine with AND;
 * the options WITHIN one filter combine with OR.
 */
export function applyFilters<TRow>(jobs: TRow[], filters: FilterDef<TRow>[], selection: FilterSelection): TRow[] {
  const byId = new Map(filters.map((def) => [def.id, def]));
  const active = selection.filter((entry) => !isEmptyValue(entry));
  if (active.length === 0) return jobs;
  return jobs.filter((job) =>
    active.every((entry) => {
      const def = byId.get(entry.id);
      if (def == null) return true;
      // Out of this filter's answer entirely — before the flip, so it cannot
      // come back through the negative half (see `excluded`).
      if (def.excluded?.(job, entry)) return false;
      const hit = def.matches(job, entry);
      return entry.negated ? !hit : hit;
    }),
  );
}

/**
 * How many jobs sit behind each option of one filter — the number the option's
 * `tag` shows.
 *
 * Counted over the WHOLE list, with no filters applied (Daniel, 2026-08-17). The
 * count says how many jobs of that kind exist at all, so the user can see what
 * the list actually holds before touching anything — it is a property of the
 * data, not of the current view.
 *
 * The consequence, on purpose: with a filter already on, the counts no longer
 * add up to the rows on screen, and an option can read "6 jobs" while ticking it
 * shows fewer (or none), because another filter excludes them. It was the other
 * way round before — the counts tracked the current view and answered "how many
 * would I get" instead.
 */
export function optionCounts<TRow>(jobs: TRow[], def: FilterDef<TRow>): Record<string, number> {
  const counts: Record<string, number> = {};
  // A date or duration filter shows no counts at all (its rows are bare labels),
  // so there is nothing to measure — and its value does not live in `ids`. A
  // freeform filter has no rows in the first place.
  if (def.kind !== "options" && def.kind != null) return counts;
  for (const option of def.options) {
    counts[option.id] = jobs.filter((job) => def.matches(job, { ids: [option.id], negated: false })).length;
  }
  return counts;
}

// (`countLabel` is GONE, 2026-09-11: it was hard-wired to "job" / "jobs" in a
// module that must not know what a list holds. `countOf(noun, n)` in
// listData.ts is the noun-aware replacement, and a registry builds its own
// option tags with it — see `FilterDef.optionTags`.)

/** How many applications are on — the mobile Filters button's counter. */
export const activeFilterCount = (selection: FilterSelection) =>
  selection.filter((entry) => !isEmptyValue(entry)).length;

/**
 * The applications that are on, each with the filter it belongs to, in the order
 * the user added them — the chips in the bar. Two applications of the same
 * filter are two chips.
 */
export function activeFilters(filters: AnyFilterDef[], selection: FilterSelection) {
  const byId = new Map(filters.map((def) => [def.id, def]));
  return selection
    .filter((entry) => !isEmptyValue(entry))
    .flatMap((entry) => {
      const def = byId.get(entry.id);
      return def == null ? [] : [{ def, instance: entry }];
    });
}

// ---- the chip's copy -------------------------------------------------------

/**
 * The condition segment's text. Read off the two condition menus: with ONE value
 * picked the choices are "is" / "is not" (node 13861-1837); with several they are
 * "is any of" / "is not" (node 13870-7296).
 *
 * FLAGGED to Daniel: the negative stays "is not" in both, so several values read
 * "Priority is not 3 priorities". "is none of" would parse better — but the node
 * says "is not", so that is what this builds.
 */
export const conditionLabel = (value: FilterValue) => {
  const choices = conditionChoices(value);
  return (choices.find((choice) => isConditionActive(value, choice)) ?? choices[0]).label;
};

/** One row of a condition menu / one Chip of a condition ChipGroup. */
export interface ConditionChoice {
  label: string;
  /** The `negated` this choice sets. Always false for a `compare` choice. */
  negated: boolean;
  /** Date and duration filters: the `compare` this choice sets. */
  compare?: DateCompare | AmountCompare;
  /**
   * Match-mode filters: the `match` this choice sets. Set together with
   * `negated`, since the four choices are two modes × the two halves of the
   * pair — see `conditionChoices`.
   */
  match?: MatchMode;
}

/**
 * The choices the condition menu offers.
 *
 * Most filters have a PAIR — the second choice is the exact opposite of the
 * first, which is why `FilterDef.matches` only answers the positive half and
 * `applyFilters` flips it. A DATE filter has its own pairs, chosen by the value:
 * after / before for one date, within / outside for a range (Figma nodes
 * 13912-12012 and 13912-13163).
 *
 * A date carrying `compare` is the ONE case with THREE choices — the Custom
 * dialog's second ChipGroup, on / before / after (Figma node 13962-8889). They
 * are not opposites of each other, so they set `date.compare` instead of
 * `negated`, and `matches` reads them directly.
 *
 * A MATCH-MODE filter (Labels) has FOUR, but they are still two pairs: two modes
 * (all / any) × the two halves. So `matches` answers only the positive half of
 * each and `applyFilters` flips the other, exactly as everywhere else.
 */
export const conditionChoices = (value: FilterValue): ConditionChoice[] => {
  // LABELS and anything else that lets the user pick ALL vs ANY (Figma nodes
  // 13984-38916 for one value, 13984-38934 for several).
  if (value.match != null) {
    // ONE value: "all of it" and "any of it" are the same thing, so the mode is
    // not offered and the copy drops it. The chosen mode is kept on the value
    // and comes back the moment a second label is ticked. Node 13984-38916.
    if (value.ids.length <= 1) {
      return [
        { label: "include", negated: false },
        { label: "do not include", negated: true },
      ];
    }
    // SEVERAL values — the documented section's copy, REWRITTEN by Daniel on
    // 2026-09-03 (sub-menu node 14101-43498 and condition list 14101-43505,
    // applied verbatim): the verb never drops, so every chip is a whole
    // phrase, and the ORDER puts the two "any" measures in the middle —
    // include all of / include any of / do not include any of / do not
    // include all of. (An "exclude if …" wording existed in the node for a
    // moment the same day; Daniel replaced it with this.) Each negative is the
    // true opposite of its positive ("do not include any of" flips "include
    // any of", "do not include all of" flips "include all of"), which is what
    // lets `applyFilters` keep flipping the positive `matches`.
    //
    // These four are LONG — about 575px on one row — so the card hugs out to
    // its own 384px maximum and they wrap to two rows, two per row, exactly as
    // the nodes draw them. Nothing measures that: the ChipGroup asks for one
    // row, the card's max-width refuses, and the chips wrap.
    return [
      { label: "include all of", negated: false, match: "all" },
      { label: "include any of", negated: false, match: "any" },
      { label: "do not include any of", negated: true, match: "any" },
      { label: "do not include all of", negated: true, match: "all" },
    ];
  }
  // A FREEFORM value has one pair, and they are true opposites, so `negated`
  // carries it like an options filter's "is" / "is not" — no `compare` needed
  // (Figma node 13995-16956, "contains" checked).
  if (value.freeform != null) {
    return [
      { label: "contains", negated: false },
      { label: "does not contain", negated: true },
    ];
  }
  // A DURATION offers the three of AMOUNT_CONDITIONS (node 13877-16124) —
  // unless it is already a `within`, which is measured ONE way and so is a list
  // of one. That is what makes the chip's condition segment inert, exactly as a
  // date RANGE's is: node 13877-14876 draws the DEFAULT cursor over it (Daniel,
  // 2026-08-24). Leaving `within` is the Custom dialog's job, not the chip's.
  const duration = value.amount;
  if (duration != null) {
    if (duration.compare === "within") {
      return [{ label: amountCompareLabel("within"), negated: false, compare: "within" }];
    }
    return AMOUNT_CONDITIONS.map((compare) => ({ label: amountCompareLabel(compare), negated: false, compare }));
  }
  const date = value.date;
  if (date != null) {
    // MONTH and YEAR have NO conditions at all (Daniel, 2026-10-02): a month or
    // a year already IS a range, so the measure is fixed at `on` — printed "in"
    // — and this list of one is what makes the chip's operator box inert
    // (node 14098-35851: "is not clickable. The operator is automatically set
    // to 'in'"). The Custom dialog hides its condition chips on both.
    const timeframe = date.timeframe ?? "day";
    if (timeframe !== "day") return [{ label: "in", negated: false, compare: "on" }];
    // RANGE next: a `within` value has no choices either, which is what makes
    // the chip's condition segment inert (Daniel, 2026-08-23 for the date,
    // restated 2026-08-24 for the duration — the node draws the DEFAULT cursor
    // over that segment). Leaving `within` is the Custom dialog's job: only it
    // can collect the second date the other three would throw away.
    if (isDateRange(date)) return [{ label: dateCompareLabel("within"), negated: false, compare: "within" }];
    if (date.compare != null) {
      return DATE_CHIP_CONDITIONS.map((compare) => ({
        label: dateCompareLabel(compare, timeframe),
        negated: false,
        compare,
      }));
    }
    // A PRESET date's pair. `after` is FIRST and, carrying `negated: false`, the
    // default a fresh filter opens on — Daniel, 2026-08-24, and both list-header
    // nodes now draw it that way (13986-45365 / I13962:8818;24979:74472). The
    // nodes used to draw `before` first; the code already defaulted to `after`,
    // so only the ORDER changed here.
    return [
      { label: "after", negated: false },
      { label: "before", negated: true },
    ];
  }
  return [
    { label: value.ids.length > 1 ? "is any of" : "is", negated: false },
    { label: "is not", negated: true },
  ];
};

/** Is this the choice the value currently sits on? */
export const isConditionActive = (value: FilterValue, choice: ConditionChoice) => {
  // A match-mode choice is a PAIR of facts — which half, and which mode — so
  // both have to agree. The one-value choices carry no `match` and fall through
  // to the plain comparison below, which is right: the mode is not on offer.
  if (choice.match != null) return choice.negated === value.negated && value.match === choice.match;
  if (choice.compare == null) return choice.negated === value.negated;
  if (value.amount != null) return value.amount.compare === choice.compare;
  return value.date?.compare === choice.compare;
};

/**
 * The value with one condition choice applied. A `compare` choice writes into
 * `date` or `amount` and holds `negated` at false — `matches` answers it in
 * full, so a flip would invert an already-complete condition. A `match` choice
 * writes BOTH halves, since it is one of two modes × one of the two halves.
 *
 * The key it writes MUST be `amount`, and TypeScript will not catch it if it is
 * not: the return type is the generic `T`, and a spread object literal in that
 * position is not excess-property-checked, so a stale `duration:` key compiled
 * happily and silently did nothing (found 2026-09-12 — the amount chips' whole
 * condition list was dead).
 */
export function withCondition<T extends FilterValue>(value: T, choice: ConditionChoice): T {
  if (choice.match != null) return { ...value, negated: choice.negated, match: choice.match };
  if (choice.compare == null) return { ...value, negated: choice.negated };
  if (value.amount != null) {
    const compare = choice.compare as AmountCompare;
    return {
      ...value,
      negated: false,
      amount: {
        ...value.amount,
        compare,
        // A single-value condition has no second end. Unreachable from the chip
        // — a `within` value has only its own choice, so this never runs on one
        // — but it keeps the value honest wherever the call comes from.
        to: compare === "within" ? value.amount.to : null,
      },
    };
  }
  return {
    ...value,
    negated: false,
    date: value.date == null ? value.date : { ...value.date, compare: choice.compare as DateCompare },
  };
}

/**
 * The value segment. ONE value shows that option — its icon and its label. More
 * than one collapses to a count, with no icon ("3 priorities"). A date shows the
 * preset's own words ("1 day ago"), one custom date ("Jan 1") or both ends of a
 * custom range ("Jan 1 — Jan 10"), never an icon.
 */
export function valueDisplay(def: AnyFilterDef, value: FilterValue): { label: string; slotLeft?: ReactNode } {
  // A FREEFORM value shows the fields that were typed into, in the def's
  // field order — worded by the def's own `freeformSummary` where it has one
  // (the Address filters' "[street], [suite], [city], [state] [postal]",
  // node 13995-16947). It can get long; the chip truncates.
  const freeform = value.freeform;
  if (freeform != null) return { label: freeformSummary(def, freeform) };
  // A DURATION shows its preset's own words ("2 hours"), one custom length
  // ("1h 30m") or both ends of a custom range ("1h 30m — 2h 45m"), never an
  // icon (documented nodes 14100-37398, 14100-37990 and 14100-37994). A custom
  // value is the table's own compact format — see the note over the jobsData
  // import of `formatDuration`.
  const amount = value.amount;
  if (amount != null) {
    // The unit is the KIND's: minutes print as the table's compact duration,
    // dollars as "$1,000" (node 14297-48920's chip), a count as the plain
    // number (node 14767-79590's chip), a percent as "5%" (node 15368-50099's
    // chip, and the Tax rate column's own format).
    // A DISCOUNT prints like money with the minus in front (see
    // DISCOUNT_PRESETS): "−$1,000".
    const format =
      def.kind === "money"
        ? formatMoney
        : def.kind === "discount"
          ? (n: number) => `\u2212${formatMoney(n)}`
          : def.kind === "count"
          ? String
          : def.kind === "percent"
            ? formatPercent
            : def.kind === "days"
              ? formatDays
              : formatDuration;
    const preset = amountPreset(def.kind, amount.preset);
    if (preset != null) return { label: preset.label };
    if (amount.from == null) return { label: "" };
    if (amount.compare === "within" && amount.to != null) {
      return { label: `${format(amount.from)} — ${format(amount.to)}` };
    }
    return { label: format(amount.from) };
  }
  const date = value.date;
  if (date != null) {
    // A WINDOW preset's label comes from the filter's own list (Scheduled
    // for); everything else from the shared DATE_PRESETS.
    if (date.preset != null) {
      const window = def.dateWindows?.find((w) => w.id === date.preset);
      return { label: window?.label ?? PRESET_BY_ID.get(date.preset)?.label ?? "" };
    }
    if (isDateRange(date) && date.from != null && date.to != null) {
      return { label: `${formatValueEnd(date, date.from)} — ${formatValueEnd(date, date.to)}` };
    }
    return { label: date.from == null ? "" : formatValueEnd(date, date.from) };
  }
  // ONE value names itself — Location included since its documented section
  // (2026-09-03): node 14101-44928 draws the whole location line in the value
  // segment, truncating at the chip's 240px value cap. (It used to COUNT even
  // at one value, through a `countValue` prop that is gone with it.)
  if (value.ids.length === 1) {
    const option = def.options.find((o) => o.id === value.ids[0]);
    if (option != null) return { label: option.label, slotLeft: option.slotLeft };
  }
  const noun = value.ids.length === 1 ? def.noun.one : def.noun.many;
  return { label: `${value.ids.length} ${noun}` };
}
