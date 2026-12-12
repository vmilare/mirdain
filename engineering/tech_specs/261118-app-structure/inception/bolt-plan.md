# Bolt plan

AI-DLC stage 2.9: Delivery Planning.

Since 2026-11-18 the plan has no dates (build tracker): bolts are in order,
each ending in a step you tick. The only fixed date is the demo, 2026-12-10.

| Bolt | Units | Tracker step | Definition of Done | Main risk |
|---|---|---|---|---|
| A1 | U1 storage, U2 signed requests | 21 · New data shape | New tables and rules have unit tests; every existing test passes with signed requests; `npm test` and `npm run typecheck` pass; learning log updated | Removing `changedBy` and friends touches every write route, the web client and many tests at once. Done route by route, tests green after each |
| A2 | U3 portfolio API | 22 · Access works (with A1) | `npm run demo` loads Tarumã's users, products and Pix feature; Carla adds and removes a user through the API, Ana is refused; `list_portfolio` answers; old demo script steps still work through the API | The demo loader grows; keep its figures in one data file, apart from the loading code |
| A3 | U4 sign-in and shell, U5 pages | 23 · Shell matches the structure | Signing in as Carla, Ana and Rafael works; the sidebar and paths match FR7; Ana adds a feature and lands on it; Carla manages users, Ana can't; both languages, both themes, phone width | The biggest UI change since B4: today's case screen must keep working inside the feature page. Move it as it is, don't rewrite it |
| A4 | U6 status | 23 (with A3) | The Pix feature shows its step and date on both pages; moving steps keeps history; tests pass | Low |
| A5 | U7 metrics | 23 (with A3); then 24 · PRD 01 done | Metric tests pass with hand-worked numbers; the product page shows the six metrics with formula and source | LTV off by a convention (start at t = 0 or 1, margin or revenue). Fixed by the PRD's formula and a test against its closed form |

**If the PRD 03 checkpoint shows we're behind:** A5 is cut first (the
product page shows its features and status only, and NPS shows as
missing), then the empty states of the Company page. Access management
(R15) and status (R16) are never cut (demo plan).

## Sequencing rationale

Storage and signing first, because everything else writes through them, and
the risky part (every write route changes) is done while no screen depends
on the new shape. The API and demo data come before any screen, so the UI is
built on real Tarumã data. Status before metrics because R16 is a must and
metrics are a should.
