# Intent: app structure (company, products, features, users)

- **PRD:** `definitions/05-prds/01-app-structure.md` (approved 2026-11-18,
  with its revision box of 2026-11-17)
- **Started:** 2026-11-18
- **Current stage:** Done (2026-11-18). PRD 01 built

## Stages and approval gates

Tick a stage only after the user has approved its artifacts.

### Inception
- [x] Requirements: `inception/requirements.md`
- [x] User stories: `inception/stories.md`
- [x] Units of work: `inception/unit-of-work.md`
- [x] Bolt plan: `inception/bolt-plan.md`

### Construction (repeat per unit)
| Unit | Functional design | Code-generation plan | Unit tests | Code summary |
|---|---|---|---|---|
| U1 portfolio storage | [x] | [x] | [x] | [x] |
| U2 signed requests | [x] | [x] | [x] | [x] |
| U3 portfolio API, MCP, demo data | [x] | [x] | [x] | [x] |
| U4 sign-in and shell | [x] | [x] | [x] | [x] |
| U5 pages | [x] | [x] | [x] | [x] |
| U6 implementation status | [x] | [x] | [x] | [x] |
| U7 product metrics | [x] | [x] | [x] | [x] |

- [x] Build and test: `construction/build-and-test.md`

## Log

- 2026-11-18: the founder read PRD 01's revision; approved, with the
  revision box as the source where it disagrees with the older sections.
  Replaces the 261105-app-structure spec, which was never written.
- 2026-11-18: inception drafted in one sitting. Three product questions
  open in `inception/requirements.md` (metrics and NPS, who moves the
  status, feature goals).
- 2026-11-18: inception approved by the founder, with Claude's proposed
  answers to the three questions (decision log, 2026-11-18). U1 starts.
- 2026-11-18: U1 done: 24 new tests, 226 in all; typecheck clean; the demo
  file rebuilds at schema version 2.
- 2026-11-18: U2 done: 17 new tests, 243 in all. Bolt A1 done. Reads stay
  open (Excel links can't carry a header); until U4 the web app can read
  but not save. See the U2 code summary.
- 2026-11-18: U3 done: 18 new tests, 261 in all. Bolt A2 done. Design notes
  folded into the code summary, as in the engine spec's later units.
- 2026-11-18: U4 and U5 done together (the shell and its pages only make
  sense together): 3 new tests, 264 in all; checked in screenshots at two
  widths, both themes, both languages. Bolt A3 done.
- 2026-11-18: U6 done: 8 new tests, 272 in all. Status for features only;
  products get it with PRD 08's hypothetical ones. Bolt A4 done.
- 2026-11-18: U7 done: 20 new tests, 292 in all. Bolt A5 done; all seven
  units built the same day (founder: "go on until the last U of PRD 01").
- 2026-11-18: after review, the founder asked for the 2026-11-17 structure as
  three tabs with subtabs (decision log). The router now has a route per
  subtab (`/app/<tab>/<subtab>`, products and features inside their tab);
  the sidebar is a tree; Features has its own tab (All features, New
  feature, Implementation board); unbuilt subtabs show a placeholder.
  Claude's miss: PRD 01's revision box said three areas, and U4 built two.
