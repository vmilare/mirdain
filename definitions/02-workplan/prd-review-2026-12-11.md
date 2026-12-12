# PRD review, 2026-12-11

The founder went through every open question and every unbuilt requirement
in PRDs 01 to 08, one at a time, with Claude. This file is the record of
the answers. The decisions that change the product are in
`decision-log.md` (2026-12-11), and each PRD carries a revision box with
its part.

**Build** means it goes into the next round; **cut** means it leaves the
PRD; **as built** means what exists is the answer.

## Across PRDs

- **Mírdain Bot** is the analyst's name from now on, in the UI and the
  docs. In code it's built from `APP_NAME` ("{{appName}} Bot"). It works on
  top of everything the company entered (registration, statements, signed
  profile, goals, products' metrics) and cites the company's own figures.
- **Approval (build).** Finance records its decision on the frozen version
  (approved, or not approved with a note; name and date). The stamp shows
  on every output; it's the journey's last step. This partly reverses
  "no approvals" (2026-11-18).
- **Hierarchy:** Company → Product → Feature. No platforms.

## PRD 01: App structure

| Item | Answer |
|---|---|
| R10 source chips | Build, with PRD 02's mapping: each card names the sheet and cell; missing metrics say what they need |
| R5/R11 unit economics | Build three cards: contribution margin per user, LTV/CAC, CAC payback, each with formula and inputs |
| R12 cohort chart | Build, with a cohort sheet in the template and Tarumã's file |
| R13 filters | Cut |
| R14 platforms | Cut |
| Feature goals (open decision) | Closed: the brief's metrics to improve plus value sizing's targets, shown together |

## PRD 02: Company setup

| Item | Answer |
|---|---|
| R1 registration | Build a small edit form on Company › Overview, with history; products and pricing stay in Products |
| R3/R4 profile | Build: self-serve from the company's own Excel. Mírdain Bot proposes a line-by-line mapping, Finance accepts or fixes each line, the app reads through it. The template stays as the fallback |
| Company context | Build an MCP tool for the registration and signed profile, and a skill rule: read the company first |
| R6 replay | Down to contribution margin (revenue, taxes on revenue, variable costs); the rest shown as taken from the file |
| R8 updates | After the demo, with Track |
| R9 KPI map | From the mapping |
| R12 products in the pro forma | As built, through PRD 08's launch case |
| R14 export | Build one workbook: the past statements, then the projection, as one timeline |
| Self-serve or onboarding? | Self-serve |
| Who signs? | Anyone with the Finance role, name recorded |
| Does the PM pick a goal? | No: the model marks pro or against; the bot explains |
| Goals CFOs set; figures FP&A closes | Open, for interviews |

## PRD 03: Product brief

| Item | Answer |
|---|---|
| R8 ranked gaps | Build: in the order raised until value drivers exist, then ranked by driver |

## PRD 04: Value drivers

| Item | Answer |
|---|---|
| R5 market sources | Build: source, link and date; "no source" otherwise |
| R6 hide a metric | Build: hide with a reason, restorable; the bot stops proposing it |

## PRD 05: Value sizing

| Item | Answer |
|---|---|
| R10 risks | Build: every risk names an owner; the step can't finish without |
| R11 progress | Build a progress strip from R22's checks |
| R20 costs | Build: each cost picks its P&L line |
| R21 bands | Build: edit a band from the driver's panel, with a reason |
| Real-Claude run | A task, not a question: still to do |

## PRD 06: Product pitch

| Item | Answer |
|---|---|
| R2 standalone page | Build a self-contained HTML file; print to PDF stays |
| R3 dashboard | Build, as the case page's first screen; layout in the [wireframe](https://claude.ai/artifact/Hwee2hkd68nxcJmTmt4TLj) |
| R4 company lines | Build monthly, 36 months per scenario, yearly totals beside |
| R7 tech section | Build from existing data, each cost and risk with an owner |
| Logo and colours | Mírdain's look only |
| Formulas in Excel | Values, with each derived line's formula and inputs as text |
| Deck | Build a PowerPoint export in the page's order, stamped with the version and the date pulled |
| Who presents | Settled in the wireframe |
| Freeze check | Fix: check the journey step on the server |

## PRD 07: Marketing website

| Item | Answer |
|---|---|
| How the evaluator gets in | The delivery report and the GitHub repository |

## PRD 08: New products

| Item | Answer |
|---|---|
| R2 driver tree | Build: Mírdain Bot proposes it, the tree check validates, the PM accepts; the account's tree is the fallback |
| Launch plan values | One per metric, as built |
| Costs on one line | Build: each cost picks its line (PRD 05) |
| Which new product? | Tarumã Investments, as built |

## Still open

- The case page wireframe: the five questions on its canvas.
- Customer interviews: the two PRD 02 questions above, and the rest in
  `open-decisions.md`.
