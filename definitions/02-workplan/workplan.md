# Workplan

- **Today:** Tuesday 2026-11-17. Re-planned for the founder's new structure
  (decision log, 2026-11-17); first written 2026-11-03.
- **Demo:** Thursday **2026-12-10**.
- **What we build:** the eight PRDs in `definitions/05-prds/`, plus the engine
  (a tech spec, shared by several PRDs). Scope, look and cut order:
  `demo-plan.md`. Hours dedicated so far: `learnings/hours-log.md`.
- **Tracker:** `demo-build-tracker.html`, published at
  https://claude.ai/artifact/Bz1r7TkgNJZDGeQZ56HWgC (ticks are saved there).
- **No work days:** Fri 11-06 → Wed 11-11.

## How the weeks run

- **Monday to Friday are build days. Saturday is the checkpoint:** a
  click-through of the week's work against its "done when", fixes, the
  next PRD reviews, and any cuts. Sunday is off. Week 1's checkpoint is on
  Thu 11-05.
- **PRDs are reviewed just in time,** before their spec, together with the
  mock of their screens. Only PRD 01 and PRD 03 are reviewed in week 1.
- **Each PRD goes through two steps:** a **spec** (one sitting: technical
  requirements, units of work and a bolt plan in
  `engineering/tech_specs/YYMMDD-label/`, approved before code starts), then
  the **build** (code and tests in small steps, one new concept per step in
  the day's learning log).
- **The engine comes first.** The engine is the financial model: the code
  that turns assumptions into the P&L, payback and break-even. Every screen
  after the brief runs on it, so it's reworked first so it can adapt to a
  company. **How is still open**, and is chosen in week 1. For example, the
  P&L lines, parameters and formulas could be described as data that one
  tested calculation reads, or the engine could offer a set of tested
  templates that a company's settings choose between. Whatever the
  approach, today's retention model becomes the **standard** case, and
  company setup plugs the company's own version in later. The engine is a
  tech spec, not a PRD: the customer sees its effects through PRDs 02, 04,
  05 and 06.

## When each piece is developed

| Piece | Review and mock | Spec | Build | Done by |
| --- | --- | --- | --- | --- |
| Engine that adapts to a company (tech spec, shared by 02, 04, 05, 06, 08) | — | Thu 11-12 (`engineering/tech_specs/261112-engine/`) | Done Thu 11-12 (U1-U6, 200 tests) | **Done 11-12** |
| 01 App structure (revised 11-17: Company, Products, Features; R15, R16) | Tue 11-17 | Thu 11-05, revised Thu 11-19 | Tue 11-17 → Fri 11-20 | **Fri 11-20** |
| 07 Marketing website | Tue 11-17 | — (small) | Wed 11-18; screenshots again Fri 12-04 | **Wed 11-18** |
| 03 Product brief | Wed 11-04 → Thu 11-05 | Sat 11-21 | Sat 11-21 | **Sat 11-21** |
| 04 Lever map | Sat 11-14 | Mon 11-23 | Mon 11-23 → Tue 11-24 | **Tue 11-24** |
| 08 New products | Tue 11-24 | Tue 11-24 | Tue 11-24 → Wed 11-25 | **Wed 11-25** |
| 05 Value ideation | Sat 11-14 | Thu 11-26 | Thu 11-26 → Fri 11-27 | **Sat 11-28** |
| 02 Company setup and financials (revised 11-17: R10 to R14) | Sat 11-28 | Mon 11-30 | Mon 11-30 → Wed 12-02 | **Wed 12-02** |
| 06 Product pitch | Sat 11-28 | Thu 12-03 | Thu 12-03 | **Thu 12-03** |

```
            Week 3              Week 4              Week 5              Buffer
            11-17→21            11-23→28            11-30→12-05         12-07→10
PRD 01      ████
PRD 07       █ website                                         █ screenshots
PRD 03          █
PRD 04                          ██
PRD 08                           ██
PRD 05                             ██
PRD 02                                              ███
PRD 06                                                 █
Demo                                     data      █ data ██ rehearsals  ███ fixes, final
```

## Week 1: agree what we build (Tue 11-03 → Thu 11-05)

| Day       | To-do                                                                                                                                                                                                                                                                                 | Output                                               |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Tue 11-03 | Write the vision, the six PRDs, the demo plan, this workplan and the hours log                                                                                                                                                                                                        | Done (commits `4819898` → `ce2f4ae`)            |
| Wed 11-04 | Review PRD 01 (app structure) and PRD 03 (product brief), and answer their open questions                                                                                                                                                                                             | 2 PRDs revised                                       |
|           | Answer PRD 04's open question 1 only: is the lever map about the levers of the business, with the feature attached in value ideation? It shapes the engine choice                                                                                                                     | Answer in PRD 04                                     |
|           | Clickable mock of the PRD 01 and PRD 03 screens: log in, My Products, My Company, My Settings, the brief                                                                                                                                                                              | Done: [mock](mock/case-lab-mock.html), [live link](https://claude.ai/artifact/S12Rnb9ytSsVNXXmjTmwnW) |
| Thu 11-05 | Iterate on the mock; approve PRD 01 and PRD 03                                                                                                                                                                                                                                        | Done 11-12                                          |
|           | Technical decisions: chart approach, offline font and design tokens, how login works locally, and **how the engine adapts to a company** (compare two or three options on today's Tarumã case, for example formulas described as data or configurable templates, and pick one) | Done 11-12: 4 entries in `engineering/tech_specs/decisions.md` |
|           | Specs for the engine and for PRD 01                                                                                                                                                                                                                                                   | 2 intents approved                                   |
|           | **Checkpoint**                                                                                                                                                                                                                                                                  |                                                      |

**Done when:** PRD 01 and PRD 03 approved with their mock, PRD 04's open
question answered, technical decisions logged, two specs approved.

## Week 2: the engine (Thu 11-12 → Sat 11-14)

| Day       | To-do                                                                                                                                                                                                                                                   | Output                                  |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| Thu 11-12 | Engine, first step: build the approach chosen on 11-05, for example the structure that describes P&L lines, parameters and formulas, and the calculation that reads it                                                                                  | A first working version with unit tests |
| Fri 11-13 | Engine, second step: today's retention model expressed in the new form (the standard case), checked against today's numbers (base payback month 16, break-even 0.638 points, cumulative R$ 18,625,318 at month 36); the API and MCP server switch to it | All model tests pass                    |
| Sat 11-14 | Fixes from the week                                                                                                                                                                                                                                     | **Engine done**                   |
|           | Rehearse today's demo once, on the new engine, as a safety net                                                                                                                                                                                          | Notes on what broke                     |
|           | Review PRD 04 (lever map) and PRD 05 (value ideation), with the mock of their screens                                                                                                                                                                   | 2 PRDs `approved`                     |
|           | **Checkpoint**                                                                                                                                                                                                                                    |                                         |

**Done when:** the engine reproduces today's numbers exactly, and today's
demo still runs on it.

## Week 3: look, website and structure (Tue 11-17 → Sat 11-21)

| Day | To-do | Output |
| --- | --- | --- |
| Tue 11-17 | The look from the approved mock in the app. The founder's new structure in the docs: decision log, PRD 01 and 02 revisions, PRDs 07 and 08, demo plan, this plan and the tracker | Commit 0ecb85f; docs updated |
| Wed 11-18 | PRD 07: the marketing website, one page for the Haas evaluator; Contact and Access the product; first screenshots | **PRD 07 done** |
| Thu 11-19 | PRD 01: company → products → features, and users with an administrator, in storage; demo loader updated. Access management (R15); every change signed by the chosen user | New data shape; access works |
| Fri 11-20 | PRD 01: Company, Products and Features in the sidebar; product metrics (new and churned users, NPS, revenue per user, LTV, CAC); implementation status (R16) | **PRD 01 done** |
| Sat 11-21 | Spec for PRD 03, then the brief: storage with history, the screen, attachments, the MCP tool that lets Claude read it | **PRD 03 done** |
| | **Checkpoint** | |

**Done when:** the website opens the product; Carla (administrator) adds a
user; Ana opens Tarumã's digital account, sees its metrics, adds the Pix
feature and fills the brief.

## Week 4: levers, new products and ideation (Mon 11-23 → Sat 11-28)

| Day | To-do | Output |
| --- | --- | --- |
| Mon 11-23 | Spec for PRD 04, then the domain lever library for payment accounts and the ranking by effect on the result (the engine ranks levers since U5); the lever map screen | Map on screen |
| Tue 11-24 | PRD 04 done (feature-lever links proposed by Claude). Review and spec PRD 08; the new-product standard tree, zero baseline, unit-tested | **PRD 04 done**; tree tests pass |
| Wed 11-25 | PRD 08: create a new product; the hypothetical products list with implementation status | **PRD 08 done** |
| Thu 11-26 | Spec for PRD 05, then the new kinds of card with sources and dates, their MCP tools, the analyst panel replacing the inbox | Cards land in the panel |
| Fri 11-27 | PRD 05: live what-if while a lever is dragged; "keep this value"; the Claude skill rewritten around the new journey | **PRD 05 musts done** |
| Sat 11-28 | Fixes from the week. Tarumã's fictional past 24 months by script (three statements and operating figures, with NPS, split by product). Review PRD 02's revision and PRD 06 | `.xlsx` in the demo data; PRDs approved |
| | **Checkpoint** | |

**Done when:** on the standard case, end to end: brief → lever map →
Claude's cards land → drag and keep a value; a hypothetical product
exists with its own case.

## Week 5: company financials, the pitch and the demo (Mon 11-30 → Sat 12-05)

| Day | To-do | Output |
| --- | --- | --- |
| Mon 11-30 | Spec for PRD 02, then registration, goals and goal management (R13); reading the past statements and the MCP tool that gives them to Claude | Statements readable by Claude |
| Tue 12-01 | PRD 02: the proposed profile, the replay of past months and sign-off; the three statements split by product (R10); cash burn and runway (R11) | Statements and runway on screen |
| Wed 12-02 | PRD 02: pro forma with the cases' scenarios (R12, should); export (R14, should) | **PRD 02 done** |
| Thu 12-03 | Spec for PRD 06, then the case page, the Excel sheet, the version stamp and the CFO's approval (feeds R16) | **PRD 06 done** |
| Fri 12-04 | Demo data v2 and demo script v2, with a fallback for every live moment. Website screenshots retaken from the finished app | `npm run demo` loads it all |
| Sat 12-05 | Rehearsal 1, in English, with a real Claude connected through MCP | Notes on what broke |
| | **Checkpoint** | |

**Done when:** one full run of demo script v2, from the website to the
CFO's approval.

## Buffer and demo (Mon 12-07 → Thu 12-10)

| Day | To-do |
| --- | --- |
| Mon 12-07 | Rehearsal 2, in Portuguese; fixes only |
| Tue 12-08 | Fixes only, no new features |
| Wed 12-09 | Final rehearsal |
| **Thu 12-10** | Reset the demo data in the morning. **Demo.** |

## Not scheduled: done only if a checkpoint frees time

Picked up in this order, only if a checkpoint finds time to spare:

1. Feature management beyond the Features list: each feature's goals in
   marketing and operating metrics (the founder's draft is open).
2. PRD 06: the dashboard (should) and the tech section (R7).
3. PRD 05: case progress (R11), risks with owners (R10).
4. PRD 01: the unit-economics cards of 2026-11-04 beside the new metrics.
5. PRD 03: the "what's missing" list and its ranking (R7, R8).
6. PRD 04: market levers, adding and hiding levers (R5, R6).
7. PRD 02: profile updates (R8).

## Cut decisions at each checkpoint

The cut order itself is in `demo-plan.md`, section 6.

| Checkpoint | If this isn't true                                           | Then                                                                                                  |
| ---------- | ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| Thu 11-05  | PRD 01, PRD 03 and the engine approach are approved          | Week 2 starts by finishing them; the engine build moves to Sat 11-14 and Mon 11-16                    |
| Sat 11-14  | The engine reproduces today's numbers                        | Stop and fix it before anything else; every later screen depends on it                                |
| Sat 11-21  | PRD 07, PRD 01 and PRD 03 are done                           | Features stay listed inside each product (no separate area) and NPS shows as missing; the brief moves to Mon 11-23 and PRD 08 keeps its brief and pitch only |
| Sat 11-28  | Value ideation works end to end, and a new product has a case | PRD 02 drops pro forma and export (R12, R14) and shows the whole company only; PRD 06 keeps case page, Excel sheet and stamp |
| Sat 12-05  | One clean rehearsal                                          | Cut every remaining "should" and "could" that failed in rehearsal                                     |

## What gets learned each week

New concepts, one per step, in that day's learning log (`learnings/`):

- **Week 2:** depending on the engine approach, for example tagged unions
  and recursion (if formulas are described as data).
- **Week 3:** relations between tables in SQL; password hashing and
  sessions; routing between screens in React; charts with SVG in React.
- **Week 4:** the same pure code in the browser and on the server; keeping
  a screen fast while values change; reading formulas from a workbook.
- **Week 5:** comparing two sources of numbers line by line; print styles;
  generating files the browser downloads.

## Biggest risks

1. **The engine that adapts to a company** (week 2). The approach isn't
   chosen yet, and every later week depends on it. It must reproduce
   today's numbers exactly before anything is built on it.
2. **Weeks 3 to 5 have no slack, and the 11-17 scope adds about two weeks
   of work.** Saturdays are now build days, and the rehearsals shrank from
   two in week 5 to one plus one in the buffer. If a day slips, the
   checkpoint applies the cut order (`demo-plan.md`, section 6), new pieces
   first.
3. **A live part fails on demo day** (Claude, MCP, the web search). Every
   live moment has a pre-seeded fallback, rehearsed in week 5.

## After the demo

Pricing, the payer and go-to-market (goal "validate a business"), Track
back in the story, and the analyst inside the app (option B).
