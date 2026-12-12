# Code summary: U8 demo data and fallback

## What was built

- **`npm run demo`:**
  - Carla's company bar of 12 months, set on 2026-10-20;
  - the Pix brief starts empty.
- **The Pix case against the bar:** it's judged against 12 months. Its base case pays back in month 16, so it misses the bar, which is the mock's story. The break-even still exists at month 12.
- **`npm run demo -- --fallback`:** also pre-loads, as Claude's proposals:
  - three findings from the fictional survey, with pages;
  - the mock's four gaps, the confirmation-screen request among them.
- **Screens:** two fictional chatbot screens in `demo/screens/` (drafting the Pix, confirming it), drawn in HTML and captured as PNG with headless Chrome at 390×844. The HTML sources are kept beside them, for redrawing.

## Decisions

- **The Pix feature stays at "brief"** (PRD 01's demo data), not "idea" as this spec's FR16 said. The status is manual (founder, 2026-11-18), and "brief" is where the demo starts.
- **The demo script and its numbers change:** "pays back by month 24" is now "by month 12". The demo script v2 is its own tracker step.

## Traceability

| Requirement | Where | Tests |
|---|---|---|
| FR16 demo data and fallback | `demo/taruma-brief.ts`, `demo/load-demo.ts`, `demo/screens/` | `load-demo.test.ts` (4 new) |
