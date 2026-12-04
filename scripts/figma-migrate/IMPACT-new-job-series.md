# Impact — "New Job · Series" Form · Next (2026-12-04)

File `QtcqFYKY3rwgAS9QTxEHlU`. Read-only measurement, before the update.
Scripts: `survey-new-job-series.js` (top-down path survey), compare script =
`compare-view-page.js` (key + structure vs published).

## Pages

| Page | id | Instances | Content overrides | Path-predicted breaks | Annotated nodes (at risk) |
|---|---|---|---|---|---|
| "Details" Step | 18594:94273 | 3,436 | 648 | 114 | 70 (7) |
| "Service" Step | 23805:30335 | 4,202 | 787 | 168 | 86 (16) |
| "Config" Step | 23805:30336 | 1,628 | 337 | 83 | 20 (0) |
| "Schedule" Step | 23805:30337 | 1,972 | 443 | 123 (+83 frozen) | 31 (2, +3 frozen) |
| Created From | 24213:35852 | 1,154 | 292 | 70 | 24 (0) |
| Thumbnail, References, divider | — | 0 | — | — | 0 |
| **Total** | | **12,392** | **2,507** | **558** | **231 (25)** |

The file's own mains are OLD builds (ListItem 5 variants, ItemGroup 2,
DisplayModule 9, Card 6, Chip 60, GroupLabel 2, SelectField 30). So this is a
REBUILD for several components, plus a few renames.

## False alarms (same component key / unchanged component → survives)

- SelectField `#️⃣ Body` → `Placeholder` (same key cd945c2b) — ~55 overrides
- SelectList `#️⃣ Body Bar › #️⃣ Content Placeholder` — Body Bar unchanged (28)
- Dialog `#️⃣ ActionBar › Button` — ActionBar unchanged (4)
- EmptyState `#️⃣ Actions › Button` → `First` (same key) (10)
- Toast `LinkButton` → `LlnkButton` (same key) (2) — NOTE: typo "Llnk" in the library
- TextField `#️⃣ Body Filled` → `Value` (same key) (2)

## Real work (rebuilds + swaps)

| Component | Where | What breaks | Approach |
|---|---|---|---|
| DisplayModule | Service 11, Config 3, Created From 3 | `#️⃣ Body` deleted → new `body` SLOT; **31 body slots, 68 designer children** + 47 header overrides (title, counter) | clone body children to parking frames; record header; re-append after |
| Card | Details 9, Service 4, Created From 5 | `#️⃣ Content Slot` deleted → new `body` SLOT; **18 slot children** + 44 overrides | clone + record |
| GroupLabel (in SelectListItemGroup headers) | Details 13, Service 14 | `#️⃣ Primary` deleted → `Content` directly; **70 overrides, 15 annotations** | record label text/icon/avatar/caption semantically |
| Chip | Service 15, Config 21, Schedule 40, Created From 10 = **86** | `#️⃣ Content` deleted → `↳ label` property; `slotLeft` invented | record label + icon; write `↳ label`, assert `slotLeft` |
| ListItem / ListItem Template / ItemGroup rows | Details 16, Service 43 (+10 ItemGroups), Config 20, Created From 14 (+2 ItemGroups) | `#️⃣ Item` chain deleted; 42 overrides | record rows semantically; rebuild |
| old InputGroup `dateSelect` (frozen swap override) | Service 3, Config 9, Schedule 22, Created From 4 = **38** | ~100 overrides | swap to new InputGroup segments=2 + write values |
| DateField empty | Details, Config, Schedule, Created From | `#️⃣ Body` → `Placeholder` is a DIFFERENT component (4aa0f2f7) — placeholder overrides lost (≤28) | record placeholder text |
| SelectField multi-select | Service, Schedule, Created From | `Frame 1 / #️⃣ Body`, `#️⃣ Counter` (~21) | record; isClearable forced true on multi |
| AvatarUser `isPrimary`→`addOn`, AvatarClient `logo`→`content` | many | variant rename | check after |

## Already retired (frozen) — Schedule page

4 old DisplayModules + 27 old ListItems (`#Body`, `#Content`, Visit/User
Avatar Templates, AvatarStack) are on a component no longer published: 83
overrides frozen, not lost. Daniel's rule (2026-10-19): retired parts get
swapped to their successor — after the update.

## Library-side changes (not losses, FYI)

- `#️⃣ Slot Top` icon: solid 16px → regular 20px
- `#️⃣ Counter` icon: regular 12px → solid 14px
- ListItem Template: one variant fewer (12 → 11; `visit` gone — 20 uses on Config)

---

# Snapshot (2026-12-04) — done

Version marked by Daniel before any write. Script: `snapshot-new-job-series.js`
(PAGE_ID + __DRY__; dry run on Config first, ended in a throw).
One locked frame per page, far right: `⚠️ Migration snapshot — <page> 2026-12-04 (do not edit)`;
`data` = JSON chunks (40,000 chars each), then one parking box per lost slot
(`slot:<slotId> owner:<ownerId>`).

| Page | Root | Lost slots copied (layers) | Items recorded | Annotated nodes | JSON |
|---|---|---|---|---|---|
| Details | 24522:7582 | 9 Card (9) | 333 | 70 | 497 KB |
| Service | 24522:19757 | 9 DM body + 10 nested ItemGroup ListItems + 4 Card (41) | 553 | 86 | 1.3 MB |
| Config | 24521:3778 | 3 DM body + 3 nested ListItemGroup Items (21) | 236 | 20 | 440 KB |
| Schedule | 24521:16294 | none (its 4 DMs are retired `bodyOnly` with a swapped local body, no slot) | 362 | 31 | 610 KB |
| Created From | 24521:11661 | 5 Card + 3 DM body + 3 nested (15) | 180 | 24 | 359 KB |

All copies fingerprint-equal to the originals; no original slot changed.
Readers vary (chip labels, group labels, dates, input groups checked).
Nested slots: `outerSlot` + `ownerIdxInOuter` map the inner owner inside the outer copy.
Restore order: outer slot copies first, then the nested ones into the restored owners.
