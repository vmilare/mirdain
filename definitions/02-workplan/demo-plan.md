# Demo plan: from the vision to the 2026-12-10 demo

Status: **draft for the founder's review**, revised 2026-11-03 to follow the
founder's six-stage journey (`../05-prds/PRD-Brief-Description.pdf`). It
turns `../01-problem-statement/product-vision.md` into what we show on
2026-12-10. **What** each stage does lives in its PRD; this file holds what
spans all of them: scope, look, build order, cut order and how we learn.

## 1. What the demo must prove

In about 15 minutes, a fictional company goes from its own spreadsheet to a
pitch the CFO can audit. The demo ends at the pitch, with the approved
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

**Not in the demo** (decisions 2026-11-03): Track (frozen vs actuals; stays
in the product), chat inside the app (option B), a slide deck file,
writing into the company's workbook, Excel with formulas, roles and
permissions.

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
with Tarumã's data, before React work. The founder iterates on it; it's
also interview material from week 1.

## 4. Build order: not the journey order

The journey runs 1 → 6, but we build the **heart of the demo first, on
today's standard template**, and plug the company profile in afterwards.
If ingestion runs late, the demo still works end to end.

| Week | Dates | Build | Learn |
|---|---|---|---|
| 1 | 11-03 → 11-09 | PRDs reviewed and approved. Clickable mock. The fictional Tarumã budget workbook (with planted issues). Chart and font decisions | First CFO conversation: would you let a tool read your model? First PM conversations with the mock |
| 2 | 11-10 → 11-16 | PRD 01 (structure, login, look). PRD 03 (brief) | Does the brief feel like homework? |
| 3 | 11-17 → 11-23 | PRD 04 (lever map) and PRD 05 musts (cards, live what-if, keep with reason), on the standard template | Levers vs tables for "what would make this fail?" |
| 4 | 11-24 → 11-30 | PRD 02: registration and goals, the engine driven by a company profile, ingestion and reconciliation | FP&A: what would you still need to trust the reconciliation? |
| 5 | 12-01 → 12-07 | PRD 06 (pitch). PRD 05 shoulds. Demo data v2, demo script v2, two full rehearsals | CFO: which output do they open first? |
| — | 12-08 → 12-09 | Buffer: fixes only | — |
| **Demo** | **12-10** | | |

**Honest read:** six PRDs, full ingestion and login in five weeks is more
than the time allows, while learning TypeScript at one concept per step.
The cut order (section 6) is part of the plan, not a fallback.

## 5. What's missing besides the PRDs

- **The engine driven by a company profile** (PRD 02). Today's model is one
  fixed formula. This is the biggest technical piece; it gets its own tech
  spec and decision record.
- **A new data shape:** company → products → features, with users.
- **A chart approach** (technical, learning value): a React chart library
  plus hand-drawn SVG for the lever sliders, or SVG for everything.
- **A font and design tokens** that work offline.
- **Translations** for every new screen, from the start.
- **Demo data v2:** the Tarumã workbook, users (PM, FP&A, CFO), the brief,
  a chatbot screen image, pre-seeded analyst cards from real public facts
  with sources.
- **A fallback for every live moment** (each PRD's section 9).
- **The current demo as a safety net:** rehearse it once in week 1.

## 6. Cut order if late

Across all six PRDs, first to last:

1. Product KPIs (01 R5), adding and hiding levers (04 R6), ranked gaps
   (03 R8).
2. Profile updates (02 R8), risks with owners (05 R10), tech section
   (06 R7), case progress (05 R11).
3. Named scenarios (05 R9), market levers (04 R5), the dashboard (06 R3),
   freeze in the pitch (06 R8).
4. The logic level of the company profile (02), current projects (01).
5. Effect preview on cards (05 R8), the "what's missing" list (03 R7),
   login (01 R1, back to today's name picker).

Never cut: the registration and goals, structure and parameters of the
profile with reconciliation, the brief's core, the ranked lever map, the
analyst cards with live what-if, the case page and the Excel sheet.

## 7. How we iterate

- **The mock is where appearance changes.** Minutes there, days in React.
- **Each week's build is shown to at least one outsider** before the next
  starts. What they do counts more than what they say.
- **Each week tests one untested bet** (the Learn column). If a
  conversation contradicts the next slice, we change or cut it before
  building, and log why.
- **Interview notes go to** `../04-research/customer-research/interviews/`.

## 8. Decisions needed now

1. **Approve the six PRDs**, or send them back.
2. **The build order** in section 4 (heart first, profile plugged in later).
3. **Mock first**, this week.
4. **Chart approach** (section 5).
5. **Who you can interview** in weeks 1-2: the plan assumes 5 PMs and
   2 CFOs by the demo.
