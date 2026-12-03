import {
  MouseEvent,
  ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";

import clsx from "clsx";

import { decimalText, isBlank, isMoneyText, padMoneyOnBlur } from "../modules/Product/NewProductForm/productRules";

import AlertBanner from "../components/AlertBanner/AlertBanner";
import Button from "../components/Button/Button";
import Chip from "../components/Chip/Chip";
import ChipGroup from "../components/Chip/ChipGroup";
import DateChip from "../components/DatePicker/DateChip";
import Month from "../components/DatePicker/Month";
import Dialog from "../components/Dialog/Dialog";
import { Divider } from "../components/Divider/Divider";
import DateField from "../components/Fields/DateField/DateField";
import InputGroup from "../components/Fields/InputGroup/InputGroup";
import SelectField from "../components/Fields/SelectField/SelectField";
import TextField from "../components/Fields/TextField/TextField";
import Input from "../components/Input/Input";
import PopoverFooter from "../components/Popover/PopoverFooter";
import Segment from "../components/SegmentedControl/Segment";
import SegmentedControl from "../components/SegmentedControl/SegmentedControl";
import SelectList from "../components/SelectList/SelectList";
import SelectListItem from "../components/SelectList/SelectListItem";
import SelectListItemGroup from "../components/SelectList/SelectListItemGroup";
import { isSameMonth } from "../utils/calendar";

import { DIALOG_MARKER } from "./shell/appShell";
import {
  FreeformField,
  FreeformValue,
  emptyFreeform,
  DATE_PRESETS,
  AnyFilterDef,
  DATE_CONDITIONS,
  AMOUNT_DIALOG_CONDITIONS,
  amountCompareLabel,
  DateCompare,
  DateTimeframe,
  DateValue,
  DateWindowPreset,
  AmountCompare,
  AmountValue,
  FIRST_YEAR,
  FilterDef,
  FilterInstance,
  FilterOption,
  FilterValue,
  YEARS_AFTER_TODAY,
  conditionChoices,
  dateCompareLabel,
  amountOf,
  amountPreset,
  amountPresets,
  COUNT_LADDER,
  DURATION_LADDER,
  MONEY_LADDER,
  datePreset,
  formatFooterDate,
  formatLongDate,
  isDateRange,
  isoOf,
} from "./filterDefs";
import { LocationRecord, TODAY, dayOffset } from "./listData";

import styles from "./App.module.scss";

// FILTER FUNCTIONALITY — the KINDS. Daniel's Figma node 14267-23297 ("Filter
// Functionality", inside the "Filters ↳ Shared Behavior" page 14199-65429)
// lists what a filter can BE, as behaviour rather than as a named filter:
// Multi-Select, Timeframe, Duration, Freeform and Money.
//
// A KIND is not a filter. "Duration" is a kind here AND the Jobs filter over
// there (jobsFilters.tsx); "Last modified" and "Status changed" are two shared
// TEMPLATES that both run on the Timeframe kind. What lives in this module is
// what a kind owns:
//   - its PREDICATE builder, generic over the row it measures, so a registry
//     hands it a reader and gets a whole filter's matching back;
//   - its CUSTOM DIALOG, where it has one. The date, duration, money and
//     address dialogs are around a thousand lines and belong to their kind, not
//     to the generic filter shell — a Timeframe dialog is Timeframe behaviour.
//
// MULTI-SELECT needs neither: its predicate is one line per registry entry
// (`ids.includes(...)`) and its UI is the plain option list in filterUI.tsx.
//
// ALL FIVE ARE BUILT since 2026-09-12, when MONEY arrived with the Estimates
// list's Total filter (section 14299-49183). Duration and Money are one
// machinery — see `amountFilter` and the `AmountValue` shape: same four
// measures, same list, same dialog, different unit.

// ---- the TIMEFRAME kind -----------------------------------------------------

/** "2026-08-17" → the day offset from TODAY, the same scale as `dayOffset`. */
const isoOffset = (iso: string) => dayOffset(`${iso}T12:00:00`);

/**
 * A MONTH value is stored as the first of that month and a YEAR value as the
 * first of January; these turn either one into its real bounds, which is what
 * `matches` compares against.
 */
const periodStartIso = (iso: string, timeframe: DateTimeframe) =>
  timeframe === "year" ? `${iso.slice(0, 4)}-01-01` : `${iso.slice(0, 7)}-01`;
const periodEndIso = (iso: string, timeframe: DateTimeframe) => {
  const date = new Date(`${iso}T12:00:00`);
  return timeframe === "year"
    ? `${date.getFullYear()}-12-31`
    : isoOf(new Date(date.getFullYear(), date.getMonth() + 1, 0));
};

/**
 * The LAST day (offset from today, `dayOffset` scale) a "Scheduled for" value
 * can match — the schedule-horizon CONFLICT rule (Figma section 14101-46526,
 * agreed with Daniel 2026-09-10). Returns:
 *   `false`  — the value can never reach beyond a horizon ("Not scheduled",
 *              no date picked): never warn;
 *   `null`   — no end at all (an open "after"): warns against EVERY finite
 *              horizon;
 *   a number — the value's last matching day: warns when it is beyond the
 *              horizon's last day.
 * Mirrors `dateFilter`'s matching exactly — "before X" ends the day before X,
 * "on"/"within" end at their period's last day (month/year expanded).
 *
 * `windows` is the filter's OWN preset list (`FilterDef.dateWindows`), passed
 * in rather than looked up: only a window filter can conflict with a horizon,
 * and which windows it offers is the registry's business, not this module's.
 */
export function scheduledValueEnd(
  date: DateValue | null | undefined,
  windows: DateWindowPreset[] = [],
): number | null | false {
  if (date == null) return false;
  if (date.preset != null) {
    const window = windows.find((w) => w.id === date.preset);
    // "Not scheduled" matches only unscheduled jobs, which the horizon never
    // hides — the node's rule 3. A PAST window ("Past due") ends before today,
    // so it can never reach beyond a horizon either; its own `to` says so.
    if (window == null || window.absent) return false;
    return window.to ?? null;
  }
  if (date.from == null) return false;
  const timeframe = date.timeframe ?? "day";
  const startOf = (iso: string) => isoOffset(timeframe === "day" ? iso : periodStartIso(iso, timeframe));
  const endOf = (iso: string) => isoOffset(timeframe === "day" ? iso : periodEndIso(iso, timeframe));
  if (isDateRange(date)) return date.to == null ? false : endOf(date.to);
  switch (date.compare) {
    case "before":
      return startOf(date.from) - 1;
    case "after":
      return null;
    // "on" — the day, or the whole month / year it falls in.
    default:
      return endOf(date.from);
  }
}

/**
 * The FORWARD windows — the preset list a date filter takes when the field it
 * reads points into the future. Three filters draw exactly these six, in this
 * order: Jobs' "Scheduled for" (node 14101-46526), Estimates' "Expires"
 * (14297-48370) and the shared "Due date" template (14320-66655, the
 * Invoices list's). A window is a complete answer, so a list built on these
 * has NO condition chips and its chip renders without a condition box.
 *
 * All three lead with the PAST row through `forwardWindows(pastLabel)`, each
 * wording it with its object's own derived status — "Past due" / "Expired" /
 * "Overdue" (Due date's arrived 2026-09-14, after its first build shipped
 * without one and Daniel updated the node). Scheduled for alone also
 * prepends its ABSENCE row ("Not scheduled") — the one field of the three a
 * row can lack.
 */
export const FUTURE_WINDOWS: DateWindowPreset[] = [
  { id: "today", label: "Today", from: 0, to: 0 },
  { id: "tomorrow", label: "Tomorrow", from: 1, to: 1 },
  { id: "next3", label: "Next 3 days", from: 0, to: 3 },
  { id: "next7", label: "Next 7 days", from: 0, to: 7 },
  { id: "next14", label: "Next 14 days", from: 0, to: 14 },
  { id: "next30", label: "Next 30 days", from: 0, to: 30 },
];

/**
 * The PAST row plus the six future ones, in the nodes' order.
 *
 * The past row arrived on 2026-09-12 (Daniel, after the review): the absence
 * row matches only the rows with NO date, so a row whose date has gone by was
 * reachable through the Custom dialog alone. It has no floor — everything up to
 * yesterday — and the two lists WORD it differently: a job is "Past due"
 * (14101-46526), an estimate is "Expired" (14297-48370). Same window, so the
 * label is the parameter.
 */
export const forwardWindows = (pastLabel: string): DateWindowPreset[] => [
  { id: "past", label: pastLabel, to: -1 },
  ...FUTURE_WINDOWS,
];

/**
 * Options + matcher for a date filter over one job field.
 *
 * The POSITIVE half of each pair is what `matches` answers; `applyFilters` flips
 * it for the negative half, so the two are exact opposites:
 *   after N days ago  = received later than that day   → before = on it or earlier
 *   within [from, to] = received on or between the two → outside = neither
 */
export function dateFilter<TRow>(
  read: (row: TRow) => string | null,
  /** WINDOW presets instead of the shared past-anchored list — Scheduled for. */
  windows?: DateWindowPreset[],
): { options: FilterOption[]; matches: FilterDef<TRow>["matches"]; excluded: FilterDef<TRow>["excluded"] } {
  return {
    options: (windows ?? DATE_PRESETS).map((preset) => ({ id: preset.id, label: preset.label })),
    // A row with NOTHING in this field is not part of a date filter's answer at
    // all (Daniel, 2026-09-12) — see `FilterDef.excluded`. Without this the
    // negative half would list every dateless row: an unscheduled job under
    // every "before" / "outside" Scheduled for, a job whose status never
    // changed under every "before" Status changed. The ABSENCE window
    // ("Not scheduled") is the one value that asks for these rows, so it is
    // exempt — `matches` answers it directly.
    excluded: (row, value) => {
      if (read(row) != null) return false;
      const preset = value.date?.preset;
      if (preset != null) {
        const window = windows?.find((w) => w.id === preset);
        if (window?.absent) return false;
      }
      return true;
    },
    matches: (row, value) => {
      const date = value.date;
      if (date == null) return true;
      const iso = read(row);
      // A WINDOW preset first, BEFORE the no-date bail: "Not scheduled" (the
      // windowless row, first in the 2026-09-09 list update) is exactly the
      // jobs with nothing in this field. A real window is a whole range, both
      // ends inclusive — "Next 7 days" = today through the end of today+7
      // (Daniel: "from today + N days; Tomorrow is tomorrow only"). Window
      // values never flip: there is no condition on them.
      if (date.preset != null) {
        const window = windows?.find((w) => w.id === date.preset);
        if (window != null) {
          // The ABSENCE row matches the empty field and nothing else.
          if (window.absent) return iso == null;
          if (iso == null) return false;
          const dayOff = dayOffset(iso);
          // An end left unset is OPEN — "Past due" / "Expired" run back
          // without a floor (`{ to: -1 }`).
          if (window.from != null && dayOff < window.from) return false;
          if (window.to != null && dayOff > window.to) return false;
          return true;
        }
      }
      // A job with NOTHING in this field matches nothing else — "after 1 week
      // ago" cannot be true of a job that has no date. (The old flag about
      // unscheduled jobs having no row is RESOLVED by "Not scheduled" above;
      // what remains: `applyFilters` FLIPS this false for the negative half
      // ("before"), so an unscheduled job still shows up under every
      // "before" / "outside" condition on the PAST-anchored filters.)
      if (iso == null) return false;
      const offset = dayOffset(iso);
      if (date.preset != null) {
        const preset = datePreset(date.preset);
        return preset == null ? true : offset > -preset.days;
      }
      // A MONTH value holds the first of its month and a YEAR value the first
      // of January; either is compared as the WHOLE period, first day to last
      // (nodes 13962-14374 / 13965-24022 / 13965-29278 / 13965-31488). A DAY is
      // just itself.
      const timeframe = date.timeframe ?? "day";
      const startOf = (iso: string) => isoOffset(timeframe === "day" ? iso : periodStartIso(iso, timeframe));
      const endOf = (iso: string) => isoOffset(timeframe === "day" ? iso : periodEndIso(iso, timeframe));

      // `within` reads BOTH ends — it is the old Range toggle (Daniel,
      // 2026-08-24) — and the two ends are whole periods: the FIRST day of
      // `from`'s period to the LAST day of `to`'s.
      if (isDateRange(date)) {
        if (date.from == null || date.to == null) return true;
        return offset >= startOf(date.from) && offset <= endOf(date.to);
      }
      if (date.from == null) return true;
      const start = startOf(date.from);
      const end = endOf(date.from);
      // `compare` is the Custom dialog's own condition and is never flipped by
      // `applyFilters` (its values always carry `negated: false`).
      switch (date.compare) {
        case "before":
          return offset < start;
        case "after":
          return offset > end;
        // "on" — the day itself, or the WHOLE month / year it falls in. Also the
        // fallback for a custom value that somehow carries no `compare`.
        default:
          return offset >= start && offset <= end;
      }
    },
  };
}

// ---- the DURATION kind ------------------------------------------------------

/**
 * Options + matcher for the DURATION filter (Figma section 13874-10420).
 *
 * `compare` IS the condition, so `applyFilters` never flips this — every value
 * carries `negated: false`, the same contract the date filter's `compare` has.
 *
 * A row with NO duration matches nothing: "at least an hour" cannot be true of a
 * job that has no length. SETTLED 2026-09-14 — a job cannot be created without
 * a duration, so only a DRAFT can be missing one (the rule is on the db's
 * `Job.durationMinutes`), and the db now holds that. The Jobs list therefore
 * shows no "No duration" row — but the LABOR list does (2026-09-16, its own
 * Est. duration section 15339-20649: a pricebook duration is optional), so
 * `ladder` picks which of the union table's rows a list offers, the money /
 * count arrangement.
 */
export function durationFilter<TRow>(
  read: (row: TRow) => number | null,
  ladder: string[] = DURATION_LADDER,
): { options: FilterOption[]; matches: FilterDef<TRow>["matches"] } {
  return amountFilter("duration", read, ladder);
}

// ---- the MONEY kind ---------------------------------------------------------

/**
 * Options + matcher for a MONEY filter (Figma section 14299-49183, built
 * 2026-09-12 for the Estimates list's Total — 14297-48909).
 *
 * The kind is the DURATION's twin: the same four measures, the same
 * single-select list over a "Custom..." row, the same Custom dialog. Only the
 * unit differs — dollars instead of minutes — so both share `amountFilter`
 * below and the `AmountValue` shape. A row with NO amount matches nothing, the
 * duration's rule.
 *
 * `ladder` picks WHICH of the money table's rows the list offers (the count
 * filters' arrangement, since 2026-09-16 when the union rows arrived): the
 * default is the eight dollar amounts every money filter always had; the
 * Clients list's three money filters each prepend their own leading row
 * ("No credit limit" / "No balance" / "No credit").
 */
export function moneyFilter<TRow>(
  read: (row: TRow) => number | null,
  ladder: string[] = MONEY_LADDER,
): { options: FilterOption[]; matches: FilterDef<TRow>["matches"] } {
  return amountFilter("money", read, ladder);
}

// ---- the COUNT kind ---------------------------------------------------------

/**
 * Options + matcher for a COUNT filter — the FOURTH amount kind (2026-09-14,
 * the Series list's "Open jobs", section 14767-79379; its own annotation
 * links the shared Amount documentation 13874-10420).
 *
 * The unit is a bare NUMBER of objects: the presets are plain numbers, the
 * chip prints the number as it is, and the Custom dialog's field has no "$"
 * and no hr + min — otherwise every part is the shared machinery, which is
 * exactly what it was shared for.
 *
 * `ladder` picks WHICH of the count table's rows the list offers (see
 * COUNT_PRESETS — the table is the union; a def whose node draws its own
 * steps passes a ladder, like the Vendors list's Current POs). The default
 * is the Open jobs / Items ladder. Resolution — the chip's copy, the
 * complete check, `amountOf` — always reads the whole table, so a custom
 * ladder needs no machinery of its own.
 */
export function countFilter<TRow>(
  read: (row: TRow) => number | null,
  ladder: string[] = COUNT_LADDER,
): { options: FilterOption[]; matches: FilterDef<TRow>["matches"] } {
  return amountFilter("count", read, ladder);
}

// ---- the DAYS kind ---------------------------------------------------------

/**
 * Options + matcher for a DAYS filter — the Clients list's two "Default"
 * filters (2026-12-02). The ladder picks the filter's own absent row.
 */
export function daysFilter<TRow>(
  read: (row: TRow) => number | null,
  ladder: string[],
): { options: FilterOption[]; matches: FilterDef<TRow>["matches"] } {
  return amountFilter("days", read, ladder);
}

// ---- the DISCOUNT kind ------------------------------------------------------

/**
 * Options + matcher for a DISCOUNT filter — the SIXTH amount kind
 * (2026-09-16, the Discounts list's own "Discount", section 15416-61777;
 * its frame annotation links the shared Amount documentation 13874-10420).
 *
 * `read` hands in the row's stored price, which production keeps NEGATIVE.
 * The filter asks how BIG the discount is, so the absolute value is taken
 * here, once, rather than in each registry where it could be forgotten —
 * which is what lets "at least $500" mean a discount of $500 or more. The
 * only thing this kind has of its own is its preset ladder; the chip copy and
 * the Custom field are money's.
 */
export function discountFilter<TRow>(
  read: (row: TRow) => number | null,
  ladder?: string[],
): { options: FilterOption[]; matches: FilterDef<TRow>["matches"] } {
  return amountFilter(
    "discount",
    (row) => {
      const price = read(row);
      return price == null ? null : Math.abs(price);
    },
    ladder,
  );
}

// ---- the PERCENT kind -------------------------------------------------------

/**
 * Options + matcher for a PERCENT filter — the FIFTH amount kind
 * (2026-09-16, the Tax rates list's "Tax rate", section 15368-50064; its
 * frame's own annotation links the shared Amount documentation
 * 13874-10420).
 *
 * The unit is a percentage: the presets are the node's nine rows, the chip
 * prints "5%", and the Custom dialog's field carries a "%" SUFFIX where the
 * money one carries a "$" prefix — otherwise every part is the shared
 * machinery. The whole table is the default ladder; the node offers all nine.
 */
export function percentFilter<TRow>(
  read: (row: TRow) => number | null,
  ladder?: string[],
): { options: FilterOption[]; matches: FilterDef<TRow>["matches"] } {
  return amountFilter("percent", read, ladder);
}

/**
 * What both amount kinds do, written once: read the number this value stands
 * for (its preset's, or the custom one) and compare the row's own against it.
 *
 * `at least` and `at most` INCLUDE the boundary (2026-09-14) — a row sitting
 * exactly on the number matches both of them and `is`. That is the whole reason
 * for the copy: the strict `over` / `under` left such a row out of both halves,
 * which read as a hole in the filter.
 */
function amountFilter<TRow>(
  kind: "duration" | "money" | "count" | "percent" | "discount" | "days",
  read: (row: TRow) => number | null,
  /** WHICH of the kind's presets the list shows; unset = all of them. */
  ladder?: string[],
): { options: FilterOption[]; matches: FilterDef<TRow>["matches"] } {
  return {
    options: amountPresets(kind)
      .filter((preset) => ladder == null || ladder.includes(preset.id))
      .map((preset) => ({ id: preset.id, label: preset.label })),
    matches: (row, value) => {
      const amount = value.amount;
      if (amount == null) return true;
      // An ABSENT preset ("No credit limit") matches the rows whose field is
      // EMPTY; a COMPLETE one ("None") means exactly its amount. Neither
      // takes a condition (see `AmountPreset.absent` / `.complete`).
      const preset = amountPreset(kind, amount.preset);
      if (preset?.absent) return read(row) == null;
      if (preset?.complete) return read(row) === preset.amount;
      const from = amountOf(kind, amount);
      if (from == null) return true;
      const own = read(row);
      if (own == null) return false;
      switch (amount.compare) {
        case "at most":
          return own <= from;
        case "is":
          return own === from;
        case "within":
          return amount.to == null ? true : own >= from && own <= amount.to;
        // "at least" — the first chip, and the fallback.
        default:
          return own >= from;
      }
    },
  };
}

// ---- the FREEFORM kind ------------------------------------------------------

/**
 * Does a typed field match the row's? A BLANK field is not part of the question
 * and always passes; a filled one is a case-insensitive SUBSTRING test, which is
 * what "contains" says — typing "Mission" finds "418 Mission St".
 */
const freeformFieldMatches = (typed: string, actual: string | null | undefined) => {
  const query = typed.trim().toLowerCase();
  return query === "" || (actual ?? "").toLowerCase().includes(query);
};

/**
 * One field of a FREEFORM filter, with its reader — the UI half ({key,
 * label, half}) plus how to read the row's own value for it.
 */
export interface FreeformFieldDef<TRow> extends FreeformField {
  read: (row: TRow) => string | null | undefined;
}

/**
 * Fields + matcher for a FREEFORM filter (Figma section 14100-36446 —
 * RENAMED from "Address" 2026-09-16: the kind serves ANY freeform filter and
 * "does not define what inputs and how many the filter uses", so the FIELDS
 * are the parameter). Spread into the def, the amount kinds' arrangement:
 * it hands back `freeformFields` (what the dialog renders) and `matches`.
 *
 * Every filled field has to match — Daniel, 2026-08-24: "if typed in 'Street
 * address' matches location address 'Street address' of one of the jobs on
 * the list, we show those jobs." Field against FIELD, so "Mission" typed
 * into City does not match a row on Mission St.
 *
 * `matches` answers the POSITIVE half only; `applyFilters` flips it for "does
 * not contain", which makes that the exact opposite: NOT every field matches.
 * SETTLED 2026-09-14 — that is what Daniel asked for: "if the user provides
 * let's say 'city' and 'street' and sets the condition to 'does not contain',
 * the filter hides the jobs where 'city' AND 'street' in their location address
 * match the provided values". Hiding the rows where every typed field matches
 * is exactly this flip, so a row matching only SOME of them is shown. The
 * alternative reading ("no field matches") is a different question and is not
 * what the filter asks.
 */
export function freeformFilter<TRow>(fields: FreeformFieldDef<TRow>[]): {
  freeformFields: FreeformField[];
  matches: FilterDef<TRow>["matches"];
} {
  return {
    freeformFields: fields.map(({ key, label, half }) => ({ key, label, half })),
    matches: (row, value) => {
      const freeform = value.freeform;
      if (freeform == null) return true;
      return fields.every((field) => freeformFieldMatches(freeform[field.key] ?? "", field.read(row)));
    },
  };
}

// ---- the kinds' Custom dialogs ----------------------------------------------

// ---- the date filter's "Custom..." dialog -----------------------------------

// The modal behind the list's "Custom..." row. REBUILT 2026-10-02 from the
// "Custom" section (14073-22059): Day single 14095-7347, Day range 14096-10083,
// Month 14098-25008, Year 14098-28104. The DS `Dialog`, titled with the
// filter's own name, holding THREE blocks:
//
//   CONTROLS (one 16px container, 16px between its parts):
//     - a `SegmentedControl`, full width, that picks the TIMEFRAME —
//       Day / Month / Year (it was a ChipGroup of three until 2026-10-02);
//     - DAY ONLY: a `ChipGroup isFullWidth` of `lg` Chips — HOW the day is
//       measured: after / before / on / within;
//     - DAY ONLY: the `DateField`(s) — "Date", or "From" + "To" in range mode.
//       They do NOT open the DatePicker (`withPicker={false}`, Daniel
//       2026-08-23) — the calendar is already in the dialog, so a field is a
//       text field that parses what is typed.
//   a `Divider`, FULL-BLEED — edge to edge, no side inset. The dialog's only
//     one: the fields moved up into the controls, so nothing separates them
//     from the calendar any more.
//   the CONTENT (16px): the calendar on Day, the period grid on Month / Year.
//   the FOOTER: Cancel on the left, "Apply" on the right.
//
// MONTH and YEAR carry NO condition and NO field (Daniel, 2026-10-02): the
// period IS a range, so the measure is always `on` — printed "in" — and the
// chip's operator box is inert (`conditionChoices` returns a list of one).
//
// REBUILT 2026-08-24 (Daniel): the "Range (within)" ToggleItem that used to
// share the Timeframe row is GONE, and its job is now the fourth condition chip,
// `within` — "it does the same thing as the Range toggle, just structured
// differently". Three things follow from that:
//   - `DateValue` has no `range` flag any more; `compare === "within"` IS the
//     range (`isDateRange`);
//   - the Condition block is shown in range mode too (nodes 13962-12748 /
//     13962-12750 now draw it), where the old build hid it;
//   - the four chips are the same on every timeframe, so switching timeframe no
//     longer rewrites the condition — only the dates are dropped.
//
// Everything inside is a DRAFT until Apply, so an unfinished edit never wipes
// the chip.
// (`isoOf` is filterDefs' — the dialogs used to keep an identical private copy
// of it, which the 2026-09-11 re-organisation removed.)
const dateOf = (iso: string | null) => (iso == null ? null : new Date(`${iso}T12:00:00`));

/** The timeframe SegmentedControl's segments, in the node's order. All three are built. */
const TIMEFRAMES: { id: DateTimeframe; label: string }[] = [
  { id: "day", label: "Day" },
  { id: "month", label: "Month" },
  { id: "year", label: "Year" },
];

// ---- the dialog's MONTH grid and YEAR list ---------------------------------

// The Month and Year timeframes' content — the documented Timeframe filter
// section (14038-21304, 2026-09-03; Month dialog 14097-21480, Year dialog
// 14098-28104). Neither has date fields or a calendar — the period IS the
// value.
//
// The cells are the DS `DateChip` since 2026-09-03 — the same component the
// day calendar uses, which is exactly what the nodes draw ("#️⃣ DateChip"):
// 36px tall, 6px radius, stretching to fill its column; the picked period =
// the chip's own `selected` (a2 fill + gray-12 stroke, Medium); the CURRENT
// period — the one holding today — reads `--text-error`, like the calendar's
// today (the nodes' annotation: "A year with the current day is highlighted").
// The old local Chip restyle (the dark pill, the full radius) is gone with it.
// There is no band: ONE period is picked, never a span of them (2026-10-02).
const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

interface PeriodListProps {
  /** "month" draws twelve chips per year; "year" draws one chip per year. */
  timeframe: "month" | "year";
  /** The picked period as an ISO first-of-period, or null. ONE period — see below. */
  from: string | null;
  onPick: (iso: string) => void;
  today: Date;
}

// Both the MONTH grid and the YEAR list — the same list of years, drawn two
// ways. Month gives each year a 36px `heading-h3` header over its twelve
// months in three touching columns, rows 4px apart (node 14097-21480); Year is
// one full-width cell per year, 4px apart, no titles (node 14098-28104). The
// list SCROLLS and opens on the period holding today (the nodes' annotation),
// or on the picked one.
function PeriodList({ timeframe, from, onPick, today }: PeriodListProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const openYearRef = useRef<HTMLDivElement>(null);

  // Open on the year that matters — the picked one, else today's (Daniel,
  // 2026-08-23; the documented nodes' "Shows the year with the current day by
  // default"). The scroll is set on the LIST, not through `scrollIntoView`:
  // that walks up every scrollable ancestor, and it would take the Timeframe
  // and Condition rows off the top of the dialog with it.
  useEffect(() => {
    const list = listRef.current;
    const year = openYearRef.current;
    if (list != null && year != null) list.scrollTop = year.offsetTop;
  }, []);

  const openYear = from != null ? Number(from.slice(0, 4)) : today.getFullYear();
  // 1990 up to ten years past today — the annotation on node 14098-28104.
  const years: number[] = [];
  for (let year = FIRST_YEAR; year <= today.getFullYear() + YEARS_AFTER_TODAY; year++) years.push(year);

  /** The period (first-of-month / first-of-year ISO) that holds today. */
  const currentIso =
    timeframe === "year"
      ? `${today.getFullYear()}-01-01`
      : `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-01`;

  // One cell — a month or a whole year: the DS DateChip. There is NO range
  // band any more (2026-10-02): a month or a year can only be picked one at a
  // time, because the period already IS the range ("in August 2026"). So a
  // cell carries two states only — picked, and the one holding today.
  const cell = (iso: string, label: string) => (
    <DateChip
      key={iso}
      day={label}
      isSelected={iso === from}
      isToday={iso === currentIso}
      band="none"
      aria-label={label}
      onClick={() => onPick(iso)}
    />
  );

  return (
    <div ref={listRef} className={clsx(styles.monthYears, timeframe === "year" && styles.monthYearsRows)}>
      {years.map((year) =>
        timeframe === "year" ? (
          <div key={year} ref={year === openYear ? openYearRef : undefined} className={styles.yearRow}>
            {cell(`${year}-01-01`, String(year))}
          </div>
        ) : (
          <div key={year} ref={year === openYear ? openYearRef : undefined} className={styles.monthYear}>
            <div className={styles.monthYearTitle}>{year}</div>
            <div className={styles.monthGrid}>
              {MONTH_LABELS.map((label, index) => cell(`${year}-${String(index + 1).padStart(2, "0")}-01`, label))}
            </div>
          </div>
        ),
      )}
    </div>
  );
}

// ---- the dialog's calendar -------------------------------------------------

// The month calendar drawn INSIDE the Custom dialog — the documented Day
// dialog (node 14095-7347, 2026-09-03; it replaced 13962-8889 / 13962-8893).
// Since 2026-09-03 each visible month IS the DS `Month` component (Daniel:
// "Use Month component from the DS") — the same piece DatePicker renders,
// which is exactly what the node embeds ("#️⃣ Month"): the 36px header with
// the title left and the lg jump-to-today / prev / next buttons right, the
// weekday captions, the fixed 6×7 DateChip grid with empty placeholders
// outside the month, and the band capped at range ends and row breaks alike.
//
// What stays local is only the ARRANGEMENT the DS root cannot provide inline
// (`DatePicker` renders as a floating card or its own drawer): one or two
// months side by side (the nav on the LAST one, moving both — node
// 14096-10085), the swipe-to-change-month gesture, and the half-picked
// range's hover preview, which `Month`'s own `onHover` contract exists for.

/** Range mode's two ends, as ISO `yyyy-mm-dd`. Its presence IS the mode. */
interface CalendarRange {
  from: string | null;
  to: string | null;
}

interface DialogCalendarProps {
  /** SINGLE mode: the picked day, or null — the dialog opens with none. */
  value?: Date | null;
  /** RANGE mode: the two ends. Passing this switches the calendar's behavior. */
  range?: CalendarRange;
  onChange: (date: Date) => void;
  /** The FIRST month on show; the arrows and swipes move on from there. */
  month: Date;
  onMonthChange: (month: Date) => void;
  /**
   * How many months side by side. 2 on desktop in range mode (node
   * 13962-12748); 1 everywhere else — mobile shows one month at a time.
   */
  monthCount?: number;
  /** "Today" — a prop so a story can pin it. Defaults to the real today. */
  today?: Date;
}

const firstOfMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth(), 1);
/** Months since year 0 — lets two months be compared with one number. */
const monthIndex = (date: Date) => date.getFullYear() * 12 + date.getMonth();

function DialogCalendar({ value, range, onChange, month, onMonthChange, monthCount = 1, today }: DialogCalendarProps) {
  // `useState` initialiser, not a bare `new Date()`: the reference must not
  // change on every render, or the "today" cell could flip mid-session.
  const [todayDate] = useState(() => today ?? new Date());
  // The day under the pointer while a range is half-picked — it previews where
  // the band would end (`Month`'s own `onHover` contract). NOT IN THE NODE (a
  // static frame cannot draw a hover), but picking a range blind is guesswork.
  // FLAGGED.
  const [hovered, setHovered] = useState<Date | null>(null);
  const goToMonth = (delta: number) => onMonthChange(new Date(month.getFullYear(), month.getMonth() + delta, 1));

  // JUMP TO TODAY (Figma nodes 13973-32477 / 13973-32495) — `Month`'s own
  // return button. It appears only once today is in NONE of the shown months,
  // and its icon points the way back. Jumping puts today in the FIRST month.
  const monthsAfterLast = monthIndex(todayDate) - (monthIndex(month) + monthCount - 1);
  const monthsBeforeFirst = monthIndex(todayDate) - monthIndex(month);
  const returnDirection = monthsAfterLast > 0 ? "right" : monthsBeforeFirst < 0 ? "left" : null;

  // Swipe sideways to change month — the same gesture (and the same 48px /
  // mostly-horizontal test) the DS DatePicker's drawer uses. A vertical drag is
  // left alone so the mobile dialog can still be swiped away.
  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    swipeStart.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const start = swipeStart.current;
    swipeStart.current = null;
    const touch = e.changedTouches[0];
    if (start == null || touch == null) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) < 48 || Math.abs(dx) <= Math.abs(dy)) return;
    goToMonth(dx < 0 ? 1 : -1);
  };

  // The band's two ends, as DATES (`Month`'s contract). With only `from`
  // picked the hovered day stands in for `to`, so the band follows the pointer.
  const from = dateOf(range?.from ?? null);
  const to = dateOf(range?.to ?? null);
  const bandEnd = to ?? (from != null && hovered != null && hovered > from ? hovered : null);
  const band = from != null && bandEnd != null ? { start: from, end: bandEnd } : null;
  // The selected chips: the range's two ends, or the single mode's one pick.
  const selectedDates = range != null ? [from, to] : [value ?? null];

  const months = Array.from({ length: monthCount }, (_, i) => new Date(month.getFullYear(), month.getMonth() + i, 1));

  return (
    <div className={styles.dialogCalendar} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      <div className={styles.dialogCalendarMonths}>
        {months.map((shown, index) => {
          // The controls live on the LAST month only, so with two of them the
          // arrows sit at the far right and move the pair together (node
          // 14096-10085).
          const withNav = index === monthCount - 1;
          // The keyboard entry point: the selected end shown in this month,
          // else the month's first day.
          const selectedHere = selectedDates.find((s) => s != null && isSameMonth(s, shown)) ?? null;
          return (
            <Month
              key={monthIndex(shown)}
              month={shown}
              today={todayDate}
              selectedDates={selectedDates}
              band={band}
              showNav={withNav}
              prevDisabled={false}
              nextDisabled={false}
              onPrev={() => goToMonth(-1)}
              onNext={() => goToMonth(1)}
              returnDirection={withNav ? returnDirection : null}
              onReturn={() => onMonthChange(firstOfMonth(todayDate))}
              onPick={onChange}
              // The hover preview only matters while a range is half-picked.
              onHover={range != null ? setHovered : undefined}
              tabbable={selectedHere ?? shown}
              slideDir={null}
            />
          );
        })}
      </div>
    </div>
  );
}

interface DateCustomProps {
  /** The filter this dialog belongs to — it names the dialog. */
  def: AnyFilterDef;
  /** The value being edited — a fresh one from the list, or the chip's. */
  value: FilterValue;
  /** The finished date. `negated` is always false — `compare` IS the condition. */
  onApply: (date: DateValue) => void;
  onClose: () => void;
  open: boolean;
  /** Presentation — the PROTOTYPE's breakpoint, not the window's (DeviceFrame). */
  breakpoint: "desktop" | "mobile";
}

function DateCustom({ def, value, onApply, onClose, open, breakpoint }: DateCustomProps) {
  // Opening on a PRESET starts empty — a preset and a custom date are
  // alternatives, so there is nothing to carry over.
  const editing = value.date != null && value.date.preset == null ? value.date : null;
  const [draft, setDraft] = useState<DateValue>({
    preset: null,
    from: editing?.from ?? null,
    to: editing?.to ?? null,
    // The dialog ALWAYS carries a measure — it is the second ChipGroup, and
    // there is no unset state for it. "after" is the first chip and the default
    // (Daniel, 2026-08-24: "'After' should be the first one and the default
    // one"). The rebuilt nodes settle it: Day 13979-32841, Month 13979-34143 and
    // Year 13979-35147 all draw `after` active.
    compare: editing?.compare ?? "after",
    timeframe: editing?.timeframe ?? "day",
  });
  // No separate flag any more — `within` IS the range (Daniel, 2026-08-24).
  const range = isDateRange(draft);
  const timeframe = draft.timeframe ?? "day";
  // The DEMO CLOCK, not the real one (fixed 2026-09-12). Every preset in this
  // prototype measures from `TODAY` in the db — "1 week ago" is a week before
  // the demo's own today — so the dialog's calendar has to agree, or the two
  // halves of one filter answer different questions: Daniel opened the Custom
  // dialog, saw the real date circled and could not square it with what
  // "after 1 week ago" had just listed. Pinned once per mount, like the
  // calendar's, so the cell cannot flip mid-session.
  const [todayDate] = useState(() => TODAY);
  const from = dateOf(draft.from);
  const to = dateOf(draft.to);
  // Two months side by side on DESKTOP in range mode (node 13962-12748); one
  // everywhere else — "on mobile we only show 1 month at a time" (Daniel).
  const monthCount = range && breakpoint === "desktop" ? 2 : 1;

  // The FIRST month on show. It follows a date typed into a field, and the
  // arrows / swipes move it on their own.
  const [month, setMonth] = useState(() => firstOfMonth(from ?? TODAY));

  /** Move the view only if `date` is not already on screen. */
  const revealMonth = (date: Date) =>
    setMonth((current) => {
      const offset = monthIndex(date) - monthIndex(current);
      return offset >= 0 && offset < monthCount ? current : firstOfMonth(date);
    });

  const setEnd = (key: "from" | "to", date: Date | null) => {
    setDraft((current) => ({ ...current, [key]: date == null ? null : isoOf(date) }));
    if (date != null) revealMonth(date);
  };

  // Clicking a day, or a month chip — both hand over an ISO date, so the rule
  // is one. SINGLE mode replaces the one pick. RANGE mode fills `from` first,
  // then `to`; a click before `from`, or one made when the range is already
  // whole, starts a new range there.
  const pickIso = (iso: string) =>
    setDraft((current) => {
      if (!isDateRange(current)) return { ...current, from: iso };
      if (current.from == null || current.to != null || iso < current.from) {
        return { ...current, from: iso, to: null };
      }
      return { ...current, to: iso };
    });

  // Switching timeframe DROPS the picked dates: a day is not a month, so
  // carrying "Aug 5" over to the Month grid would leave a value nobody chose.
  //
  // The CONDITION survives, but MONTH and YEAR no longer have one (Daniel,
  // 2026-10-02): a month or a year IS a range, so the measure is forced to
  // `on` — which prints as "in" (`dateCompareLabel`) — and the chips are not
  // drawn at all. Coming back to Day restores the condition the day value had,
  // so a trip through Month cannot silently rewrite it.
  const lastDayCompare = useRef<DateCompare>(draft.compare ?? "after");
  const setTimeframe = (next: DateTimeframe) => {
    setSubmitted(false);
    if (timeframe === "day" && draft.compare != null) lastDayCompare.current = draft.compare;
    setDraft((current) => ({
      ...current,
      timeframe: next,
      from: null,
      to: null,
      compare: next === "day" ? lastDayCompare.current : "on",
    }));
  };

  // The condition chips. Picking one keeps `from` — the date already chosen
  // becomes the range's first end, or the single value again — and always drops
  // `to`, so a half-finished range can never survive the switch.
  const setCompare = (next: DateCompare) => setDraft((current) => ({ ...current, compare: next, to: null }));

  // Apply is ALWAYS enabled (Daniel, 2026-12-02, Figma 14096-8066): it
  // "1. Validates inputs. 2. Applies the value. 3. Closes the Dialog." A
  // missing date is marked only after Apply is pressed ("Missing Value —
  // Validates when submitting the form"), with the DateField's own "Choose
  // [Label]" copy. Month and Year have no field: with nothing picked, Apply
  // shows an error AlertBanner ("Select month" / "Select year", Figma
  // 15992-70665 / 15992-73407) that disappears as soon as a period is picked.
  const ready = range ? draft.from != null && draft.to != null : draft.from != null;
  const [submitted, setSubmitted] = useState(false);
  const missing = (iso: string | null) => submitted && timeframe === "day" && iso == null;

  // What the DateFields SHOW (Daniel, 2026-08-23): the month spelled out on
  // desktop, shortened on the phone — where "Date from" and "Date to" share one
  // row, so a long month name would truncate. Typed input is still parsed the
  // same way; this only changes the committed text.
  const formatField = breakpoint === "desktop" ? formatLongDate : formatFooterDate;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      // The filter's own name titles the dialog, not the word "Custom".
      title={def.label}
      errorMessage={
        submitted && timeframe !== "day" && !ready ? (
          <AlertBanner type="banner" status="error" orientation="vertical">
            {timeframe === "month" ? "Select month" : "Select year"}
          </AlertBanner>
        ) : undefined
      }
      breakpoint={breakpoint}
      // DIALOG_MARKER is a plain class the outside-click handlers look for. No
      // z-index override: the menu and the option list close when the dialog
      // opens, so it sits on the normal --z-modal layer.
      // The DS Dialog card is already 608px wide, the node's own width.
      className={DIALOG_MARKER}
      // Every block below brings its own 16px — the DS default would add 24
      // between them.
      bodyPadded={false}
      footer={
        // Cancel / Apply since the documented Timeframe section (2026-09-03,
        // nodes 14095-7347 / 14097-21480 / 14098-28104 — every variant draws
        // the ghost Cancel in the left slot). The old picked-date preview
        // (Daniel, 2026-08-23, node 13979-35697) is GONE from the design; the
        // duration dialog still carries its own. Apply stays disabled until a
        // value is picked, the nodes' annotation.
        <PopoverFooter
          leadingButton={
            <Button variant="ghost" size="lg" onClick={onClose}>
              Cancel
            </Button>
          }
        >
          <Button
            variant="solid"
            size="lg"
            onClick={() => {
              setSubmitted(true);
              if (!ready) return;
              onApply(draft);
              onClose();
            }}
          >
            Apply
          </Button>
        </PopoverFooter>
      }
    >
      {/* CONTROLS — ONE 16px container, 16px between its parts (Daniel,
          2026-10-02; Figma 14095-7347 single / 14096-10083 range): the
          timeframe SegmentedControl, then the Day condition chips, then the
          date field(s).
          MONTH and YEAR hold NEITHER: the measure is always "in" and the
          period is picked in the grid below, so the container is the
          SegmentedControl alone (nodes 14098-25008 / 14098-28104). */}
      <div className={styles.dateCustomControls}>
        {/* The timeframe picker is a SegmentedControl since 2026-10-02 — it was
            a ChipGroup of three. Full width, `lg`, the control owning the
            value. */}
        <SegmentedControl isFullWidth value={timeframe} onChange={(next) => setTimeframe(next as DateTimeframe)}>
          {TIMEFRAMES.map((option) => (
            <Segment key={option.id} value={option.id}>
              {option.label}
            </Segment>
          ))}
        </SegmentedControl>

        {timeframe === "day" && (
          <>
            {/* CONDITION — the four measures, the ChipGroup filling the
                container's width (`isFullWidth`, the node's four equal chips).
                The range measure is included: it is the chip that PUTS the
                dialog in range mode. It is STORED as `within` and PRINTED as
                "range" — `dateCompareLabel` carries both renamings. */}
            <ChipGroup isFullWidth>
              {DATE_CONDITIONS.map((choice) => (
                <Chip key={choice} size="lg" isSelected={draft.compare === choice} onClick={() => setCompare(choice)}>
                  {dateCompareLabel(choice, timeframe)}
                </Chip>
              ))}
            </ChipGroup>

            {range ? (
              // Two fields sharing the row, 16px apart. Neither opens a
              // DatePicker, like the single field. The labels are the node's
              // "From" / "To" (they read "Date from" / "Date to" before).
              <div className={styles.dateCustomFields}>
                <Input label="From">
                  <DateField
                    value={from}
                    onDateChange={(date) => setEnd("from", date)}
                    withPicker={false}
                    formatValue={formatField}
                    isValid={!missing(draft.from)}
                  />
                </Input>
                <Input label="To">
                  <DateField
                    value={to}
                    onDateChange={(date) => setEnd("to", date)}
                    withPicker={false}
                    formatValue={formatField}
                    isValid={!missing(draft.to)}
                  />
                </Input>
              </div>
            ) : (
              <Input label="Date">
                <DateField
                  value={from}
                  // NO DatePicker (Daniel, 2026-08-23): the calendar is right
                  // below, so a second one on top of it would be in the way. The
                  // field still parses whatever is typed and hands back a Date.
                  withPicker={false}
                  // The single field is "Month D, YYYY" on BOTH breakpoints
                  // (Figma 15951-60052); only From / To shorten on mobile.
                  formatValue={formatLongDate}
                  onDateChange={(date) => setEnd("from", date)}
                  isValid={!missing(draft.from)}
                />
              </Input>
            )}
          </>
        )}
      </div>

      {/* FULL-BLEED — edge to edge, no side inset (Daniel, 2026-08-23). The
          dialog's ONE divider since 2026-10-02: it closes the controls
          container, and the calendar / period grid follows it. */}
      <Divider contrast="medium" />

      {/* The chosen timeframe's own content. MONTH and YEAR: the period list,
          which carries its own 16px padding and scrolls behind the line. DAY
          gets the calendar. */}
      {timeframe !== "day" ? (
        <PeriodList timeframe={timeframe} from={draft.from} onPick={pickIso} today={todayDate} />
      ) : (
        <div className={styles.dateCustomSelection}>
          <DialogCalendar
            value={range ? undefined : from}
            range={range ? { from: draft.from, to: draft.to } : undefined}
            onChange={(date) => pickIso(isoOf(date))}
            month={month}
            onMonthChange={setMonth}
            monthCount={monthCount}
            // The demo clock — see `todayDate` above. Without it the grid
            // circles the REAL today and the "jump to today" button aims at
            // the wrong month.
            today={todayDate}
          />
        </div>
      )}
    </Dialog>
  );
}

// ---- the duration filter's "Custom..." dialog ------------------------------

// The modal behind the duration list's "Custom..." row — the documented Form
// section (14100-38325, 2026-09-03: No Range nodes 13923-24049 desktop /
// 13923-24742 mobile, Range 13923-24617 / 13923-24921, plus their Filled
// twins). The DS `Dialog`, titled with the filter's own name, holding:
//
//   ONE BODY BLOCK (16px all round, 16px between its parts) since 2026-10-03 —
//   the Divider that used to split the condition from the fields is GONE, and
//   both sit directly in the body slot:
//     - a `ChipGroup` of `lg` Chips: at least / at most / is / **range** (the
//       stored value is still `within`; `amountCompareLabel` prints it). This
//       is the ONE place a range can be chosen, because it is the only place
//       that can collect a second value.
//     - one `Input` labelled with the FILTER's name ("Est. duration" on the
//       jobs list — node 14758-68026 draws the label and the dialog title from
//       it, the same rule the Money dialog follows), or, in a range, two
//       Inputs labelled "From" and "To" STACKED 24px apart;
//     - each is the DS `InputGroup` in its TextField + SelectField shape: hours
//       typed with an "hr" suffix, minutes picked from a list with a "min" one.
//   the FOOTER: a ghost Cancel and a solid Apply, like the date and address
//     dialogs. The old value-being-built preview (node 13983-38225) is GONE
//     from the design — the Filled nodes (14100-39378 / 14100-40342) draw a
//     plain Cancel / Apply pair too.
//
// Apply stays disabled until the value is complete — the nodes' annotations:
// "until the 'date' Input is filled out", and on a range "until both the
// 'From' and the 'To' inputs are filled out".
//
// Everything inside is a DRAFT until Apply, so an unfinished edit never wipes
// the chip.

/** The minutes the picker offers — quarter hours, as everywhere else in the app. */
const MINUTE_OPTIONS = ["00", "15", "30", "45"];

/** A duration split into what the two fields hold. */
interface DurationParts {
  hours: string;
  minutes: string;
}

const splitDuration = (total: number | null): DurationParts =>
  total == null
    ? // A ZERO in the hours field, not a blank — the empty nodes draw "0 hr" /
      // "00 min" in the filled style (13923-24049 / 13923-24617). Zero still
      // counts as "not filled in", which is what keeps Apply disabled.
      { hours: "0", minutes: "00" }
    : { hours: String(Math.floor(total / 60)), minutes: String(total % 60).padStart(2, "0") };

/**
 * What the two fields add up to, or null when they add up to nothing. An empty
 * hours field with "00" minutes is NOT a duration of zero — it is a field the
 * user has not filled in, which is what keeps Apply disabled.
 */
const joinDuration = (parts: DurationParts): number | null => {
  const total = (parseInt(parts.hours, 10) || 0) * 60 + (parseInt(parts.minutes, 10) || 0);
  return total > 0 ? total : null;
};

/**
 * One SelectField inside the Custom dialog. The list is a body portal — the
 * dialog's own body would clip it — marked with DIALOG_MARKER so the chip's
 * `useAnchoredCard` counts it as part of the dialog and does not close the whole
 * stack underneath it. Outside clicks are caught in the CAPTURE phase: the
 * Dialog card stops `pointerdown` from bubbling to the document, so a
 * bubble-phase listener would never see a click on another field in the dialog.
 */
function useDialogSelect(mobile: boolean) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ left: number; top: number; width: number } | null>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  const measure = (el: HTMLElement) => {
    const rect = el.getBoundingClientRect();
    return { left: rect.left, top: rect.bottom + 4, width: rect.width };
  };

  const toggle = (el: HTMLElement) => {
    if (open) {
      setOpen(false);
      return;
    }
    triggerRef.current = el;
    if (!mobile) setPos(measure(el));
    setOpen(true);
  };
  const close = () => setOpen(false);

  useEffect(() => {
    if (!open || mobile) return undefined;
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (cardRef.current?.contains(target) === true) return;
      if (triggerRef.current?.contains(target) === true) return;
      setOpen(false);
    };
    const onResize = () => {
      if (triggerRef.current != null) setPos(measure(triggerRef.current));
    };
    document.addEventListener("pointerdown", onDown, true);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("resize", onResize);
    };
  }, [open, mobile]);

  return { open, pos, cardRef, toggle, close };
}

type DialogSelect = ReturnType<typeof useDialogSelect>;

/** One "N hr / NN min" row — the DS InputGroup's TextField + SelectField shape. */
function DurationInput({
  label,
  value,
  onChange,
  pop,
  mobile,
  error,
  onBlur,
}: {
  /** UNSET on a single value — see the amount dialogs' no-label rule. */
  label?: string;
  value: DurationParts;
  onChange: (next: DurationParts) => void;
  pop: DialogSelect;
  mobile: boolean;
  /** undefined = valid; "" = the group's own "Provide [Label]"; else the text. */
  error?: string;
  /**
   * The hours field lost focus, or a minutes value was picked — with the value
   * the field ends with (a minutes pick has not reached the parent's state yet).
   */
  onBlur?: (finalValue: DurationParts) => void;
}) {
  // The list's rows are the same on either breakpoint — only the shell differs.
  const items = (
    <SelectListItemGroup>
      {MINUTE_OPTIONS.map((minutes) => (
        <SelectListItem
          key={minutes}
          label={minutes}
          select="single"
          selected={minutes === value.minutes}
          onClick={() => {
            onChange({ ...value, minutes });
            pop.close();
            onBlur?.({ ...value, minutes });
          }}
        />
      ))}
    </SelectListItemGroup>
  );

  return (
    <>
      {/* Input takes exactly ONE field, so the minutes list is its sibling, not
          a second child. */}
      <Input label={label}>
        <InputGroup isValid={error === undefined} errorMessage={error === undefined || error === "" ? undefined : error}>
          <TextField
            value={value.hours}
            onBlur={() => onBlur?.(value)}
            // Digits only — the field is a number of hours, and the mobile
            // keyboard follows. Leading zeros are dropped because the field
            // STARTS at "0" (the node's empty state): typing after it would
            // otherwise read "02" where the user meant "2".
            onChange={(e) => {
              // Up to 2 digits, "tel" keyboard (Shared Fields → Duration,
              // 15980-42416).
              const digits = e.target.value.replace(/\D/g, "").slice(0, 2);
              onChange({ ...value, hours: digits.replace(/^0+(?=\d)/, "") });
            }}
            keyboard="tel"
            suffix="hr"
            aria-label={`${label ?? "Duration"} hours`}
          />
          <SelectField
            value={value.minutes}
            suffix="min"
            open={pop.open}
            aria-label={`${label ?? "Duration"} minutes`}
            onClick={(e: MouseEvent<HTMLDivElement>) => pop.toggle(e.currentTarget)}
          />
        </InputGroup>
      </Input>
      {pop.open &&
        (mobile ? (
          <SelectList variant="drawer" breakpoint="mobile" open onClose={pop.close} title="Minutes">
            {items}
          </SelectList>
        ) : (
          pop.pos != null &&
          createPortal(
            <div
              ref={pop.cardRef}
              className={clsx(styles.filtersSub, DIALOG_MARKER)}
              style={{ left: pop.pos.left, top: pop.pos.top }}
            >
              <SelectList
                variant="inline"
                open
                onClose={pop.close}
                // The SelectField → SelectList rule: the card matches the
                // trigger's width.
                style={{ width: pop.pos.width, minWidth: pop.pos.width, maxWidth: pop.pos.width }}
              >
                {items}
              </SelectList>
            </div>,
            document.body,
          )
        ))}
    </>
  );
}

interface DurationCustomProps {
  def: AnyFilterDef;
  value: FilterValue;
  /** The finished duration. `negated` is always false — `compare` IS the condition. */
  onApply: (duration: AmountValue) => void;
  onClose: () => void;
  open: boolean;
  /** Presentation — the PROTOTYPE's breakpoint, not the window's (DeviceFrame). */
  breakpoint: "desktop" | "mobile";
}

function DurationCustom({ def, value, onApply, onClose, open, breakpoint }: DurationCustomProps) {
  const mobile = breakpoint === "mobile";
  // Opening on a PRESET starts empty — a preset and a custom duration are
  // alternatives, so there is nothing to carry over (the same rule the date
  // dialog follows). The CONDITION does carry over: the list header's chips have
  // already set it, and arriving on "at least" after choosing "at most" would undo a
  // decision the user just made.
  const editing = value.amount != null && value.amount.preset == null ? value.amount : null;
  const [compare, setCompare] = useState<AmountCompare>(value.amount?.compare ?? "at least");
  const [from, setFrom] = useState<DurationParts>(() => splitDuration(editing?.from ?? null));
  const [to, setTo] = useState<DurationParts>(() => splitDuration(editing?.to ?? null));

  const fromPop = useDialogSelect(mobile);
  const toPop = useDialogSelect(mobile);

  const within = compare === "within";
  const fromMinutes = joinDuration(from);
  const toMinutes = joinDuration(to);

  // Apply stays disabled until there is something to apply (the nodes'
  // annotation: "until the 'date' Input is filled out" / "until both the 'From'
  // and the 'To' inputs are filled out"): one length, or BOTH ends of a range —
  // and the second end has to be the LONGER one, or the range is empty and the
  // filter would silently match nothing. That last check is INVENTED, flagged:
  // the nodes draw no error state for a backwards range.
  // REPLACED 2026-12-02 (Figma 14100-38325): Apply is always enabled and
  // validates instead — "Provide [Label]" for an empty field after Apply, and
  // "Must be greater than From" on the To field's blur when To is less than
  // From (equal ends pass).
  const [submitted, setSubmitted] = useState(false);
  // "Less than From" is a SNAPSHOT taken when To loses focus (or on Apply) —
  // typing does not change it; the next focus loss re-checks it. From losing
  // focus re-checks it only while it is shown, so fixing From clears it.
  const [toLess, setToLess] = useState(false);
  const isLess = (fromValue: number | null, toValue: number | null) =>
    fromValue != null && toValue != null && toValue < fromValue;
  const fromError = submitted && fromMinutes == null ? "" : undefined;
  const toError = !within
    ? undefined
    : submitted && toMinutes == null
      ? ""
      : toLess
        ? "Must be greater than From"
        : undefined;
  const ready = within ? fromMinutes != null && toMinutes != null && toMinutes >= fromMinutes : fromMinutes != null;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      // The filter's own name titles the dialog, not the word "Custom".
      title={def.label}
      breakpoint={breakpoint}
      className={DIALOG_MARKER}
      // Both blocks below bring their own 16px — the DS default would add 24
      // between them.
      bodyPadded={false}
      footer={
        // Cancel / Apply since the documented Form section (2026-09-03, nodes
        // 13923-24049 / 13923-24617 — every variant draws the ghost Cancel in
        // the left slot). The old value-being-built preview (an hourglass +
        // the text, node 13983-38223) is GONE from the design.
        <PopoverFooter
          leadingButton={
            <Button variant="ghost" size="lg" onClick={onClose}>
              Cancel
            </Button>
          }
        >
          <Button
            variant="solid"
            size="lg"
            onClick={() => {
              setSubmitted(true);
              setToLess(within && isLess(fromMinutes, toMinutes));
              if (!ready) return;
              onApply({
                compare,
                preset: null,
                from: fromMinutes,
                to: within ? toMinutes : null,
              });
              onClose();
            }}
          >
            Apply
          </Button>
        </PopoverFooter>
      }
    >
      {/* ONE body block since 2026-10-03 (Daniel): the chips and the fields sit
          directly in the body slot, 16px all round and 16px apart, and the
          full-bleed Divider that used to separate two blocks is GONE. Every
          rebuilt amount node now draws that — body slot VERTICAL, gap 16,
          padding 16, zero dividers (Est. duration 14758-68026, Total
          14299-49210, Items 14854-31217 …). */}
      <div className={styles.amountCustomBody}>
        <ChipGroup isFullWidth>
          {AMOUNT_DIALOG_CONDITIONS.map((choice) => (
            <Chip key={choice} size="lg" isSelected={compare === choice} onClick={() => {
                setCompare(choice);
                // A new condition starts with a clean slate of errors.
                setSubmitted(false);
                setToLess(false);
              }}>
              {amountCompareLabel(choice)}
            </Chip>
          ))}
        </ChipGroup>

        {/* The single field and the range's "From" SHARE one state, which is
            the node's own annotation made real (13923-24617): "selecting
            'range' automatically populates 'From' with that value". Leaving
            the range keeps whatever was typed into the second row, so a slip
            on the chips costs nothing; only Apply reads it. */}
        {within ? (
          // A duration's two ends STACK, 24px apart, in their own `Inputs`
          // frame — the hr/min pair needs the full width, so it cannot share a
          // row the way money's From / To do.
          <div className={styles.amountCustomStack}>
            <DurationInput
              label="From"
              value={from}
              onChange={setFrom}
              pop={fromPop}
              mobile={mobile}
              error={fromError}
              onBlur={(finalFrom) => {
                if (toLess) setToLess(isLess(joinDuration(finalFrom), toMinutes));
              }}
            />
            <DurationInput
              label="To"
              value={to}
              onChange={setTo}
              pop={toPop}
              mobile={mobile}
              error={toError}
              onBlur={(finalTo) => setToLess(isLess(fromMinutes, joinDuration(finalTo)))}
            />
          </div>
        ) : (
          // A SINGLE value is labelled with the FILTER'S OWN NAME (Daniel,
          // 2026-10-03 — every rebuilt node draws it: "Est. duration", "Cost",
          // "Tax rate", "Current POs"), and the generic spec's annotation says
          // so in words: "Label inherits the name from the 'Filters' menu".
          // This reverses the 2026-09-16 no-label rule, so the name now appears
          // twice — once as the dialog title, once over the field. Confirmed
          // deliberate.
          <DurationInput label={def.label} value={from} onChange={setFrom} pop={fromPop} mobile={mobile} error={fromError} />
        )}
      </div>
    </Dialog>
  );
}

// ---- the Money dialog -------------------------------------------------------

// The MONEY kind's Custom dialog — section 14299-49210, built 2026-09-12,
// rebuilt with the rest on 2026-10-03. The duration dialog's twin, and
// deliberately so: the same Dialog titled with the filter's name, the same four
// `lg` condition Chips in the same single body block (no Divider any more), the
// same Cancel / Apply footer with Apply disabled until the value is there (the
// node's annotations: "Stays disabled until the value is provided" / "until
// both inputs are filled out").
//
// What differs is the field: ONE `Input` labelled with the FILTER'S OWN NAME —
// "Cost", "Total", "Tax rate", "Current POs" (every rebuilt node draws it, and
// the generic spec annotates it: "Label inherits the name from the 'Filters'
// menu") — holding a TextField with a "$" PREFIX for money, a "%" SUFFIX for
// percent and nothing for a count. A range swaps it for "From" and "To", and
// those two sit SIDE BY SIDE on both breakpoints (280px each in the 608px card,
// 164px each in the drawer), where the duration's stack. Hence its own row
// class.
//
// Dollars are whole numbers here — every node draws "$1,000", no cents — so the
// field takes digits only. The db stores cents-bearing totals (3480.5), and the
// comparison is against the real number: "over $3,480" includes it.
interface MoneyCustomProps {
  def: AnyFilterDef;
  value: FilterValue;
  /** The finished amount. `negated` is always false — `compare` IS the condition. */
  onApply: (amount: AmountValue) => void;
  onClose: () => void;
  open: boolean;
  breakpoint: "desktop" | "mobile";
}

/**
 * What sits in front of the number: "$" for money, "−$" for a DISCOUNT (Figma
 * 15416-61777 — the user types the size, the sign is printed), nothing for
 * count and percent, which carries a "%" suffix instead.
 */
const amountPrefix = (def: AnyFilterDef): string | undefined =>
  def.kind === "money" ? "$" : def.kind === "discount" ? "\u2212$" : undefined;

/** What follows the number: "%" for a percent, "days" for the days kind. */
const amountSuffix = (def: AnyFilterDef): string | undefined =>
  def.kind === "percent" ? "%" : def.kind === "days" ? "days" : undefined;

/**
 * The Shared Fields input rules (Figma "Shared Behavior → Shared Fields",
 * 15980-17497, 2026-12-02), per kind:
 * - AMOUNT (money, discount): digits and one dot, a comma becomes a dot, up to
 *   7 digits before it and 3 after, padded to 2 decimals on blur, "0.00"
 *   placeholder, "decimal" keyboard.
 * - PERCENT (Tax rate 15368-50064): the same, but up to 3 digits before the dot
 *   and at most 100 — "Can't be greater than 100%", checked on blur.
 * - INTEGER (count): digits only, up to 5, "tel" keyboard.
 * - DAYS: digits only, up to 3, "tel" keyboard, "days" suffix.
 */
const isDecimalKind = (def: AnyFilterDef) => def.kind === "money" || def.kind === "discount" || def.kind === "percent";
const amountTyped = (def: AnyFilterDef, raw: string, previous: string): string => {
  if (isDecimalKind(def)) {
    const text = decimalText(raw);
    const ok = def.kind === "percent" ? isPercentDigitsText(text) : isMoneyText(text);
    return ok ? text : previous;
  }
  const max = def.kind === "days" ? 3 : 5;
  return raw.replace(/\D/g, "").slice(0, max);
};
const isPercentDigitsText = (value: string) =>
  (value === "" || /^\d*\.?\d*$/.test(value)) &&
  (value.split(".")[1] ?? "").length <= 3 &&
  (value.split(".")[0] ?? "").length <= 3;
const amountNumber = (text: string) => (isBlank(text) ? null : Number(text));
const MAX_FILTER_PERCENT = 100;

function MoneyCustom({ def, value, onApply, onClose, open, breakpoint }: MoneyCustomProps) {
  // Opening on a PRESET starts empty — a preset and a custom amount are
  // alternatives (the duration dialog's rule). The CONDITION carries over: the
  // list header's chips have already set it.
  const editing = value.amount != null && value.amount.preset == null ? value.amount : null;
  const decimal = isDecimalKind(def);
  const shown = (n: number | null | undefined) => (n == null ? "" : decimal ? padMoneyOnBlur(String(n)) : String(n));
  const [compare, setCompare] = useState<AmountCompare>(value.amount?.compare ?? "at least");
  const [from, setFrom] = useState(shown(editing?.from));
  const [to, setTo] = useState(shown(editing?.to));

  const within = compare === "within";
  const fromAmount = amountNumber(from);
  const toAmount = amountNumber(to);

  // Apply is ALWAYS enabled (Daniel, 2026-12-02, Figma 14100-38325): "1.
  // Validates the form. 2. Applies the filter. 3. Closes the Dialog." Errors:
  // - Missing Value — after Apply only; the TextField's own "Enter [Label]".
  // - Less Than From — on the To field's blur (and on Apply): "Must be greater
  //   than From". It fires when To is LESS than From, so equal ends pass.
  // - Over 100% (percent only) — on blur: "Can't be greater than 100%".
  const [submitted, setSubmitted] = useState(false);
  // The focus-loss errors are SNAPSHOTS taken when the field loses focus (or
  // on Apply): typing does not change them, the next focus loss re-checks
  // them. From losing focus also re-checks To's error while it is shown, so
  // fixing From clears "Must be greater than From".
  const [checked, setChecked] = useState<{ from?: string; to?: string }>({});
  const overMax = (n: number | null) => def.kind === "percent" && n != null && n > MAX_FILTER_PERCENT;
  const check = (key: "from" | "to", fromValue: number | null, toValue: number | null): string | undefined => {
    const n = key === "from" ? fromValue : toValue;
    if (overMax(n)) return "Can't be greater than 100%";
    if (key === "to" && within && n != null && fromValue != null && n < fromValue) return "Must be greater than From";
    return undefined;
  };
  const fieldError = (key: "from" | "to"): string | undefined => {
    const n = key === "from" ? fromAmount : toAmount;
    if (submitted && n == null) return ""; // "" = the field's default "Enter [Label]"
    return checked[key];
  };
  const fromError = fieldError("from");
  const toError = within ? fieldError("to") : undefined;
  const valid =
    fromAmount != null &&
    !overMax(fromAmount) &&
    (!within || (toAmount != null && !overMax(toAmount) && toAmount >= fromAmount));

  const field = (key: "from" | "to", label: string, ariaLabel: string) => {
    const text = key === "from" ? from : to;
    const set = key === "from" ? setFrom : setTo;
    const error = key === "from" ? fromError : toError;
    return (
      <Input label={label}>
        <TextField
          value={text}
          onChange={(e) => set(amountTyped(def, e.target.value, text))}
          onBlur={() => {
            if (decimal) set(padMoneyOnBlur(text));
            setChecked((current) =>
              key === "from"
                ? {
                    from: check("from", fromAmount, toAmount),
                    to: current.to === undefined ? undefined : check("to", fromAmount, toAmount),
                  }
                : { ...current, to: check("to", fromAmount, toAmount) },
            );
          }}
          keyboard={decimal ? "decimal" : "tel"}
          placeholder={decimal ? "0.00" : undefined}
          prefix={amountPrefix(def)}
          suffix={amountSuffix(def)}
          isValid={error === undefined}
          errorMessage={error === undefined || error === "" ? undefined : error}
          aria-label={ariaLabel}
        />
      </Input>
    );
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      // The filter's own name titles the dialog (annotated "Inherits the name
      // from the 'Filters' menu").
      title={def.label}
      breakpoint={breakpoint}
      className={DIALOG_MARKER}
      bodyPadded={false}
      footer={
        <PopoverFooter
          leadingButton={
            <Button variant="ghost" size="lg" onClick={onClose}>
              Cancel
            </Button>
          }
        >
          <Button
            variant="solid"
            size="lg"
            onClick={() => {
              setSubmitted(true);
              setChecked({ from: check("from", fromAmount, toAmount), to: check("to", fromAmount, toAmount) });
              if (!valid) return;
              onApply({ compare, preset: null, from: fromAmount, to: within ? toAmount : null });
              onClose();
            }}
          >
            Apply
          </Button>
        </PopoverFooter>
      }
    >
      {/* ONE body block, no Divider — see the duration dialog above. */}
      <div className={styles.amountCustomBody}>
        <ChipGroup isFullWidth>
          {AMOUNT_DIALOG_CONDITIONS.map((choice) => (
            <Chip key={choice} size="lg" isSelected={compare === choice} onClick={() => {
                setCompare(choice);
                // A new condition starts with a clean slate of errors.
                setSubmitted(false);
                setChecked({});
              }}>
              {amountCompareLabel(choice)}
            </Chip>
          ))}
        </ChipGroup>

        {/* The single field and the range's "From" SHARE one state — the node's
            annotation: "selecting 'range' automatically populates 'From' with
            that value". A single value is labelled with the FILTER'S OWN NAME;
            a range labels both ends From / To, SIDE BY SIDE on both
            breakpoints. */}
        {within ? (
          <div className={styles.amountCustomRow}>
            {field("from", "From", `${def.label} from`)}
            {field("to", "To", `${def.label} to`)}
          </div>
        ) : (
          field("from", def.label, def.label)
        )}
      </div>
    </Dialog>
  );
}

// ---- the Freeform dialog ----------------------------------------------------

// The FREEFORM filter's whole interface — the documented section 14100-36446
// (nodes 14100-36447 desktop / 14100-36463 mobile, 2026-09-03; it replaced
// 13988-53606 / 13988-53696). Unlike every other filter this one never opens a
// list — there is nothing to list — so the row in the Filters menu opens this
// straight away, and so does the chip's value segment.
//
// The DS `Dialog`, titled with the filter's name, holding:
//
//   ONE BODY BLOCK (16px all round, 16px between its parts) since 2026-10-03 —
//   no Divider, the amount dialogs' rule:
//     - a `ChipGroup` of two `lg` Chips, "contains" / "does not contain". The
//       same pair the chip's condition segment offers, from the same
//       `conditionChoices` source — so the dialog and the chip cannot drift.
//     - the DEF's `Input`s, 24px apart — five for the two address filters, one
//       for MFG (labelled with the FILTER's name since 2026-10-03, where it
//       used to draw no header) — each with a PLAIN label: the "(optional)"
//     condition was dropped on 2026-09-16 (Daniel), because every field of a
//     freeform filter is optional and the word was on all of them at once. The
//     only difference between the breakpoints is the address filters' last
//     row: DESKTOP puts State / Province and Postal code side by side (280px
//     each inside the 608px card), MOBILE stacks all five.
//
// The footer is a plain Cancel / Apply pair — not the value-preview footer the
// date and duration dialogs use, because the value is already legible in the
// fields above it.
//
// Everything is a DRAFT until Apply — the condition chips included — the same
// contract the other two dialogs have, so an unfinished edit never touches the
// chip.
interface FreeformCustomProps {
  def: AnyFilterDef;
  value: FilterValue;
  onApply: (freeform: FreeformValue, negated: boolean) => void;
  onClose: () => void;
  open: boolean;
  breakpoint: "desktop" | "mobile";
}

// The FREEFORM kind's dialog (section 14100-36446): titled with the filter's
// own name, the contains / does-not-contain chips, then the DEF's OWN fields
// (`freeformFields` — the kind does not define them; the generic node draws
// one labelled input, the Address filters five). Consecutive `half` fields
// share a desktop row (the Address State / Postal pair); mobile stacks all.
function FreeformCustom({ def, value, onApply, onClose, open, breakpoint }: FreeformCustomProps) {
  const fields = def.freeformFields ?? [];
  const [draft, setDraft] = useState<FreeformValue>(() => value.freeform ?? emptyFreeform(def));
  // The condition is part of the draft too: re-opening the dialog seeds it from
  // the application ("contains" on a fresh one — `negated: false`), and only
  // Apply writes it back.
  const [negated, setNegated] = useState(value.negated);

  // A ONE-FIELD filter (MFG, MFG part #) is labelled with the FILTER'S OWN
  // NAME when the field declares none of its own — the rebuilt nodes draw it
  // ("MFG", "MFG part #": 15339-34571 / 15339-34948) and the generic spec says
  // so in words: "Label inherits the name from the 'Filters' menu". Before
  // 2026-10-03 that field drew no header at all.
  //
  // The fallback is deliberately scoped to the single-field case: in a
  // multi-field filter every field names itself, and borrowing the filter's
  // name for one of them would be wrong.
  //
  // NO label condition on any of them (Daniel, 2026-09-16 — the "(optional)"
  // is gone from Location address and Billing address): in a freeform filter
  // every field is optional, so the word sat on all five at once and carried
  // no information.
  // Apply is ALWAYS enabled (Daniel, 2026-12-02, Figma 14100-36446): it
  // validates first. With EVERY field blank:
  // - a multi-field filter (Location / Billing address, 14947-21952 /
  //   14947-34564) shows the error banner "At least one field should have
  //   value" and marks no field;
  // - a ONE-field filter (MFG, MFG part #) marks the field itself with its
  //   "Enter [Label]" and shows no banner (15339-34571's annotation).
  const ready = fields.some((spec) => (draft[spec.key] ?? "").trim() !== "");
  const [submitted, setSubmitted] = useState(false);
  const single = fields.length === 1;
  const showError = submitted && !ready;

  const field = (spec: FreeformField) => (
    <Input key={spec.key} label={spec.label ?? (single ? def.label : undefined)}>
      <TextField
        isValid={!(single && showError)}
        aria-label={spec.label ?? def.label}
        value={draft[spec.key] ?? ""}
        onChange={(e) => setDraft((current) => ({ ...current, [spec.key]: e.target.value }))}
      />
    </Input>
  );

  // The fields in order, consecutive HALF pairs sharing a desktop row.
  const rows: ReactNode[] = [];
  for (let i = 0; i < fields.length; i += 1) {
    const spec = fields[i]!;
    const next = fields[i + 1];
    if (breakpoint === "desktop" && spec.half === true && next?.half === true) {
      rows.push(
        <div key={spec.key} className={styles.freeformCustomRow}>
          {field(spec)}
          {field(next)}
        </div>,
      );
      i += 1;
    } else {
      rows.push(field(spec));
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={def.label}
      errorMessage={
        !single && showError ? (
          <AlertBanner type="banner" status="error" orientation="vertical">
            At least one field should have value
          </AlertBanner>
        ) : undefined
      }
      breakpoint={breakpoint}
      className={DIALOG_MARKER}
      // The block below brings its own 16px; the DS default would add 24 more.
      bodyPadded={false}
      footer={
        <PopoverFooter
          leadingButton={
            <Button variant="ghost" size="lg" onClick={onClose}>
              Cancel
            </Button>
          }
        >
          <Button
            variant="solid"
            size="lg"
            onClick={() => {
              setSubmitted(true);
              if (!ready) return;
              onApply(draft, def.freeformContainsOnly === true ? false : negated);
              onClose();
            }}
          >
            Apply
          </Button>
        </PopoverFooter>
      }
    >
      {/* CONDITION — "contains" / "does not contain" as lg Chips in a 16px row
          (node 14100-36449), the pair `conditionChoices` already defines for a
          freeform value. Picking one only marks it; Apply commits it. */}
      {/* ONE body block since 2026-10-03, no Divider — the amount dialogs'
          rule, and the rebuilt freeform nodes draw the same body slot
          (VERTICAL, gap 16, padding 16, zero dividers: the generic spec
          14100-36446, Billing address 14947-34564, MFG 15339-34571). */}
      <div className={styles.freeformCustomBody}>
        {/* A "contains"-only filter (MFG, MFG part #) draws no chips. */}
        {def.freeformContainsOnly !== true && (
          <ChipGroup isFullWidth>
            {conditionChoices(value).map((choice) => (
              <Chip
                key={choice.label}
                size="lg"
                isSelected={negated === choice.negated}
                onClick={() => setNegated(choice.negated)}
              >
                {choice.label}
              </Chip>
            ))}
          </ChipGroup>
        )}

        {/* The fields keep their own 24px rhythm inside the block — every one
            carries a label above it, so they need more room between them than
            the 16px that separates them from the chips. The address nodes draw
            that as an `Inputs` frame with gap 24. A SINGLE field needs no frame
            at all, which is what the one-field nodes draw. */}
        {rows.length === 1 ? rows : <div className={styles.freeformCustomFields}>{rows}</div>}
      </div>
    </Dialog>
  );
}

// ---- the Custom dialog, for whichever kind asked for it ---------------------

// Date and duration each have their own Custom dialog; every place that opens
// one holds a FilterInstance and wants one back, so the choice is made here
// instead of at each of the three call sites.
interface CustomDialogProps {
  def: AnyFilterDef;
  instance: FilterInstance;
  breakpoint: "desktop" | "mobile";
  /** The application with its new custom value — ready for `upsertFilter`. */
  onApply: (next: FilterInstance) => void;
  onClose: () => void;
}

export function CustomDialog({ def, instance, breakpoint, onApply, onClose }: CustomDialogProps) {
  if (def.kind === "freeform") {
    return (
      <FreeformCustom
        def={def}
        value={instance}
        breakpoint={breakpoint}
        open
        // The dialog owns the condition since the documented section
        // (14100-36446): its own chips edit the contains / does not contain
        // pair, so Apply writes `negated` back along with the fields. The
        // chip's condition segment still edits the same pair between visits.
        onApply={(freeform, negated) => onApply({ ...instance, freeform, negated })}
        onClose={onClose}
      />
    );
  }
  if (def.kind === "duration") {
    return (
      <DurationCustom
        def={def}
        value={instance}
        breakpoint={breakpoint}
        open
        // `negated` stays false: the dialog's own measure chips ARE the
        // condition (see `withCondition`).
        onApply={(amount) => onApply({ ...instance, negated: false, amount })}
        onClose={onClose}
      />
    );
  }
  // MoneyCustom serves the COUNT and PERCENT kinds too — the same number
  // dialog, with the "$" only where the kind is money (the Open jobs Custom
  // nodes draw the bare field) and a "%" suffix only where it is percent (the
  // Tax rate Custom nodes, 15368-50101).
  //
  // EVERY amount kind must be listed here: the fall-through below is the DATE
  // dialog, so a kind that is missing opens a calendar under the filter's own
  // title. That is exactly what `percent` did when it arrived (caught in the
  // browser on 2026-09-16, not by the compiler — `def.kind` is a string
  // union and nothing forces this branch to cover it).
  if (def.kind === "money" || def.kind === "count" || def.kind === "percent" || def.kind === "discount" || def.kind === "days") {
    return (
      <MoneyCustom
        def={def}
        value={instance}
        breakpoint={breakpoint}
        open
        onApply={(amount) => onApply({ ...instance, negated: false, amount })}
        onClose={onClose}
      />
    );
  }
  return (
    <DateCustom
      def={def}
      value={instance}
      breakpoint={breakpoint}
      open
      onApply={(date) => onApply({ ...instance, negated: false, date })}
      onClose={onClose}
    />
  );
}
