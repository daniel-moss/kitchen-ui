# Impact — "View · Next" › "↳ Shared Behavior" page (2026-12-01)

File `54dNq5bLwhXf3fXwts0Jvx`, page `14031:20299` (5 sections: The Shell,
Partially Hidden Objects, No Objects Match, Edge Cases, Search). Read-only
measurement, before the update. Survey script: `survey-view-shared-behavior.js`.

## Size

378 placed instances, 2,496 instances in all, 510 content overrides (plus 266
layout-only), 60 annotated nodes.

## The path survey over-reports — the key comparison is the truth

The name-path survey predicted 132 breaks (TopBarNav 119, TopBarView 9,
EmptyState 4) and the loss of 34 `tabs` slots (68 Tab children). **All of
these are false alarms**: the instances carry OLD layer names
(`#️⃣ TopBarNavTitle`, `#️⃣ TopBarNavSlotRight`, `#️⃣ TopBarViewFilter`), but the
file's own mains already match the published ones part by part — same
component keys, same property ids.

8 overrides do not resolve: Button `componentProperties` on a hidden icon
layer (`…;4373:7004`). Button is unchanged by the update — not a loss.

## What the update really changes (key + structure + property comparison)

| Component | Uses | Change | Risk |
|---|---|---|---|
| `#️⃣ TopBarNavTitleSlotRight` | 34 | new variant prop `liveUsers` (default `true`); options `avatarGroup\|tabs` → `none\|tabs\|iconButton`; used variant `instance=tabs` no longer exists by that name | all 34 are `instance=tabs`. May come out `liveUsers=true` (an invented avatar group). If it maps to a different variant node, the TabGroup's `tabs` SLOT content is lost: **34 slots, 68 Tabs** |
| `#️⃣ TopBarNavTitle` | 34 | `slotRight=true` default nested part changes `avatarGroup` → `none, liveUsers=true` | our instances override it to `tabs` — the override is on a surviving property; verify after |
| `TopBarView` | 34 | variant `breakpoint=desktop, searchOn=false` DELETED (2026-10-08, search always open) | **13 instances** stay on a retired main → swap to `desktop, searchOn=true`. Each has 3 annotations (instance, Filters button, View button) + TabGroup `style=underlined` override |
| `TopBarView` desktop/searchOn=true | 4 | nested SearchField default `state` `active` → `default` | the 4 "Search" frames do not override `state` → their field loses the active look unless asserted |
| `SidebarNav` | 17 | nested item layer renamed `NavSidebarItem/…` → `SidebarNavItem`, same key | none |

Everything else used on the page (47 component sets) is identical.
`StatusBar`, `_InputBackground` and `NavSidebarItem/…` are not published —
already frozen, unrelated to this update.

## Plan

1. Snapshot: clone the 34 `tabs` slot contents into parking frames + record
   tab labels/selection; record the 13 retired TopBarViews (annotations, tab
   style, tab content, button labels) and the 4 search-on SearchField states;
   annotation count per section.
2. After the update: assert `liveUsers=false` on the 34; restore the tabs only
   where lost; swap the 13 TopBarViews; assert SearchField `state` on the 4
   (Daniel to confirm); compare annotation counts.

---

# Whole file (added 2026-12-01, after Daniel: "the update affects all pages")

All 24 pages read. Thumbnail and Explorations hold no instances (Explorations
has 30 annotations on plain layers — unaffected). Section-divider pages are
empty. Scripts: `inventory-view-pages.js`, `compare-view-page.js`,
`snapshot-view-pages.js`.

## Extra changes seen on the other pages (key comparison)

| Component | Where | Change | Expected outcome (from the 2026-10-30 Job Details run) |
|---|---|---|---|
| TextField / DateField / SelectField parts | Filters pages with forms | parts renamed (`#️⃣ Body Empty`→`Placeholder`, `#️⃣ Body Filled`→`Value`), `⚙️ slotLeft`→`slotLeft`; SelectField gains `isClearable`/`fitContent` | same keys + text-prop ids → content survives; check |
| old InputGroup (key 4d2f4be2) | Jobs 6, Labor Rates 6 — all `textSelect` | gone from the library; `#️⃣ Field` now holds the new InputGroup (89badf8f, `segments`) | stays FROZEN as a swap override → swap to 2-segment text/select + write values |
| AvatarVendor | Bill 6, POs 6, Vendors 6 | `status` → `addOn` | check visuals |
| `#️⃣ ItemTextLine` | View Menu 71 | 63 → 75 variants (additive) | none |
| Toggle, `#️⃣ Slot Right Instance`, `_InputBackground`, `InputGroup`, `NavSidebarItem/…` | various | not published | already frozen or replaced by parent |

## Totals across the file

- TopBarNav headers with tabs: **106** (212 tabs copied)
- Desktop TopBarViews on the deleted "search off" variant: **85** (all to swap; their tabs copied) — plus 4 search-on ones on the first page
- Old InputGroups to swap: **12**
- Field instances recorded for checking: 170; AvatarVendors: 18
- Annotated nodes recorded: **539** on 17 pages

Snapshots: one locked frame per page, far right, named
`⚠️ Migration snapshot — <page> 2026-12-01 (do not edit)`. All copies matched
their originals; no original slot changed.

---

# After the update (2026-12-01) — result

Figma kept by itself: 106 TopBarNav headers (tabs + liveUsers=false), 84 of 85
deleted-variant TopBarViews (moved to desktop/searchOn=true with tabs, labels,
annotations), all field values, 18 AvatarVendors (status=none → addOn=none).

Fixed by script, each verified against the snapshot:
- 12 frozen InputGroups (Labor Rates 6, Jobs 6) → new InputGroup segments=2
  (First text "0"+"hr", Last select "00"+"min"). Texts equal 12/12, 0 old left.
- 4 search-on TopBarViews (first page, "Search") Figma did not update →
  swapComponent to the new main; tabs, style, buttons, SearchField (filled,
  active) unchanged.
- "The Shell" bar: Filters note had moved to the View button, View note lost →
  both put back by button label.
- View Menu: 22 retired `#️⃣ Segment` → swapped; swapComponent set FIXED sizing
  (64 → 36 px), so each one's sizing modes were copied back. All 22 equal.
- Annotation counts equal to the snapshot on all 17 pages.
