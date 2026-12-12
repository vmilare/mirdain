# Demo plan: from the vision to the 2026-12-10 demo

Status: **draft for the founder's review**, revised 2026-11-17 for the
founder's new structure (two sites; Company, Products and Features) and
first revised 2026-11-03 to follow the
founder's six-stage journey (`../05-prds/PRD-Brief-Description.pdf`). It
turns `../01-problem-statement/product-vision.md` into what we show on
2026-12-10. **What** each stage does lives in its PRD; this file holds what
spans all of them: scope, look, build order, cut order and how we learn.

## 1. What the demo must prove

In about 15 minutes, a fictional company goes from its own spreadsheet to a
pitch the CFO can audit. The demo opens on the marketing website (PRD 07)
and enters the product from it. The demo ends at the pitch, with the approved
version frozen: Track is mentioned, not shown. The audience leaves believing four things:

1. **"It learns our company."** It reads our financial model and proves it
   reproduces it.
2. **"I'd start here instead of a spreadsheet."** A short brief is enough.
3. **"It thinks with me."** The analyst brings examples, options and risks,
   visually, and every idea shows its effect on the numbers first.
4. **"The CFO can't knock it down."** Every number is computed, every fact
   sourced, every assumption owned by a logged-in person.

The demo runs on **option A**: the PM's Claude in one window, the app in the
other (decision log, 2026-11-03).

## 2. The six stages and their PRDs

| Stage | PRD | Status | In one line |
|---|---|---|---|
| 1. App structure | [01](../05-prds/01-app-structure.md) | draft | Login; My Products, My Company, My Settings; products with KPIs and features |
| 2. Company setup | [02](../05-prds/02-company-setup.md) | draft | Registration, goals, and full ingestion of the company's Excel model, reconciled |
| 3. Product brief | [03](../05-prds/03-product-brief.md) | draft | Register a feature, compile what's known, list what's missing |
| 4. Lever map | [04](../05-prds/04-lever-map.md) | draft | Value levers of the domain, market and company, ranked by value |
| 5. Value ideation | [05](../05-prds/05-value-ideation.md) | draft | Analyst cards, live what-if, scenarios, risks, on the company's own P&L |
| 6. Product pitch | [06](../05-prds/06-product-pitch.md) | draft | Case page, dashboard, and an Excel sheet in the company's own lines |
| Marketing website | [07](../05-prds/07-marketing-website.md) | draft | One page for the Haas evaluator: vision, screenshots, who it's for; Contact and Access the product |
| New products | [08](../05-prds/08-new-products.md) | draft | A hypothetical product through the same journey, from a zero baseline |

**Revised 2026-11-17** (decision log): the app becomes Company, Products
and Features (PRD 01's revision box). PRD 01 adds access management by an
administrator (R15) and implementation status from idea to financial
approval (R16). PRD 02 adds the company's financials: statements split by
product, cash burn and runway, pro forma, goal management, export (R10 to
R14). Feature management is a draft (open decisions).

**Not in the demo** (decisions 2026-11-03): Track (frozen vs actuals; stays
in the product), chat inside the app (option B), a slide deck file,
writing into the company's workbook, Excel with formulas, roles beyond
administrator and user (the administrator is in, 2026-11-17).

## 3. Appearance

The same principles apply to every PRD (requirement R9 of PRD 01):

1. **An analyst's deck, not a dashboard.** One message per card: the
   finding as the title, then the chart, then the source.
2. **The result is always visible** while working on a feature: net impact,
   payback, and break-even against the bar.
3. **Computed, found and suggested content look different**: plain; with a
   source chip and date; dashed with an AI mark and adopt / adapt / dismiss.
4. **Color is never the only signal.** Confidence is always written.
5. **Calm by default.** White space, one accent color.
6. **Both languages, both themes.** English and pt-BR with Brazilian
   formats; light and dark.

**Mock first.** A clickable HTML mock of the key screens of each stage,
with Tarumã's data, before React work. The look is iterated there, in
week 1.

## 4. Build order: not the journey order

The journey runs 1 → 6, but we build **the engine and the heart of the demo
first** (brief, lever map, value ideation), on a standard case that
reproduces today's numbers, and plug company setup in afterwards. If
ingestion runs late, the demo still works end to end. The week-by-week
plan, with who does what and the checkpoints, is in `workplan.md`.

**Honest read:** six PRDs, full ingestion and login in five weeks is more
than the time allows, while learning TypeScript at one concept per step.
The cut order (section 6) is part of the plan, not a fallback.

## 5. What's missing besides the PRDs

- **An engine that adapts to each company** (PRD 02). Today's model is one
  fixed formula. How it will adapt is still open: for example, formulas
  described as data, or configurable templates. It's the biggest technical
  piece, chosen in week 1 with its own decision record and tech spec.
- **A new data shape:** company → products → features, with users.
- **A chart approach** (technical, learning value): a React chart library
  plus hand-drawn SVG for the lever sliders, or SVG for everything.
- **A font and design tokens** that work offline.
- **Translations** for every new screen, from the start.
- **Demo data v2:** the Tarumã workbook, users (PM, Head of Product, FP&A), the brief,
  a chatbot screen image, pre-seeded analyst cards from real public facts
  with sources.
- **A fallback for every live moment** (each PRD's section 9).
- **The current demo as a safety net:** rehearse it once in week 1.

## 6. Cut order if late

Across all eight PRDs, first to last. The new pieces of 2026-11-17 come
first, so the original journey stays whole:

0. PRD 02's pro forma (R12) and export (R14); the split by product (R10
   shows the whole company only); PRD 08's pro forma link (R4), then its
   lever map and ideation (brief and pitch only); NPS (shown as missing);
   the marketing website in Portuguese (07 R5).
1. The product dashboard, in PRD 01's order: a feature's platforms
   (01 R14), filters (01 R13), cohort chart (01 R12), the KPI map from the
   profile (01 R10), then the KPI cards (01 R5, R11). Also adding and
   hiding levers (04 R6), ranked gaps (03 R8).
2. Profile updates (02 R8), the analyst's screen request (03 R9), risks
   with owners (05 R10), tech section (06 R7), case progress (05 R11).
3. Named scenarios (05 R9), market levers (04 R5), the dashboard (06 R3),
   freeze in the pitch (06 R8).
4. The logic level of the company profile (02), current projects (01).
   Then the rest of company setup (02): cash burn and runway (R11),
   the profile's structure and parameters with reconciliation, then
   registration and goals (moved
   here on 2026-12-02 to make room for value sizing's goals with evidence; until then
   the standard template and the product figures stand in).
5. Effect preview on cards (05 R8), the "what's missing" list (03 R7),
   login (01 R1, back to today's name picker).

Never cut: the marketing website, access management (01 R15),
implementation status (01 R16), the brief's core, the ranked lever map, the
analyst cards with live what-if, value sizing's goals with evidence (05 R12-R20), the case page and the Excel sheet.

## 7. How we iterate

- **The mock is where appearance changes.** Minutes there, days in React.
- **Every Saturday checkpoint** is a click-through of the week's build
  against its "done when" (`workplan.md`). What doesn't work is fixed or
  cut before the next week starts, and the reason is logged.

## 8. Decisions needed now

1. **Approve the six PRDs**, or send them back.
2. **The build order** in section 4 and the weeks in `workplan.md`.
3. **Mock first**, this week.
4. **Chart approach** (section 5).
