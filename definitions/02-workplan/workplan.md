# Workplan

- **Today:** Tuesday 2026-11-03.
- **Demo:** Thursday **2026-12-10**.
- **What we build:** the six PRDs in `definitions/05-prds/`, plus the engine
  (a tech spec, shared by several PRDs). Scope, look and cut order:
  `demo-plan.md`. Hours dedicated so far: `learnings/hours-log.md`.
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

| Piece                                                                 | Review and mock                                  | Spec      | Build                  | Done by             |
| --------------------------------------------------------------------- | ------------------------------------------------ | --------- | ---------------------- | ------------------- |
| Engine that adapts to a company (tech spec, shared by 02, 04, 05, 06) | — (PRD 04, open question 1, answered Wed 11-04) | Thu 11-12 (`engineering/tech_specs/261112-engine/`) | Fri 11-13 → Mon 11-16 | **Sat 11-14** (today's numbers on the engine) |
| 01 App structure                                                      | Wed 11-04 → Thu 11-05                           | Thu 11-05 | Mon 11-16 → Tue 11-17 | **Tue 11-17** |
| 03 Product brief                                                      | Wed 11-04 → Thu 11-05                           | Wed 11-18 | Wed 11-18              | **Wed 11-18** |
| 04 Lever map                                                          | Sat 11-14                                        | Thu 11-19 | Thu 11-19 → Fri 11-20 | **Sat 11-21** |
| 05 Value ideation                                                     | Sat 11-14                                        | Mon 11-23 | Mon 11-23 → Wed 11-25 | **Sat 11-28** |
| 02 Company setup                                                      | Sat 11-21                                        | Thu 11-26 | Thu 11-26 → Mon 11-30 | **Mon 11-30** |
| 06 Product pitch                                                      | Sat 11-28                                        | Tue 12-01 | Tue 12-01 → Wed 12-02 | **Wed 12-02** |

```
            Week 1     Week 2        Week 3              Week 4              Week 5              Buffer
            11-03→05   11-12→14      11-16→21            11-23→28            11-30→12-05         12-07→09
Review      01, 03     04, 05 (Sat)  02 (Sat)            06 (Sat)
Specs       eng., 01
Engine                 ███
PRD 01                               ██
PRD 03                                 █
PRD 04                                  ██
PRD 05                                                   ███
PRD 02                                                      ██               █
PRD 06                                                                        ██
Demo                                                                            █ data  ██ rehearsals  ██ fixes, final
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

## Week 3: structure, brief and levers (Mon 11-16 → Sat 11-21)

| Day       | To-do                                                                                                                                                                                | Output                     |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------- |
| Mon 11-16 | PRD 01: company → products → features, and users, in storage; demo loader updated                                                                                                  | New data shape             |
| Tue 11-17 | PRD 01: sign-in by name picker, and every change signed by that user; the app shell from the mock (My Products, My Company, My Settings, the journey steps, the look, both languages)        | **PRD 01 done**      |
| Wed 11-18 | Spec for PRD 03 (morning), then the brief: storage with history, the screen, attachments, the MCP tool that lets Claude read it                                                      | **PRD 03 done**      |
| Thu 11-19 | Spec for PRD 04 (morning), then the domain lever library for payment accounts (part of the standard case), break-even for any lever and the ranking by effect on the result (tested) | Levers ranked              |
| Fri 11-20 | PRD 04: the lever map screen; feature-lever links proposed by Claude                                                                                                                 | Map on screen              |
| Sat 11-21 | Fixes from the week                                                                                                                                                                  | **PRD 04 done**      |
|           | Tarumã's fictional past 24 months (three statements plus operating figures), generated by a script, with one month planted that doesn't tie                                       | `.xlsx` in the demo data |
|           | Review PRD 02 (company setup), with the mock of registration, the proposed profile and the reconciliation report                                                                     | PRD `approved`           |
|           | **Checkpoint**                                                                                                                                                                 |                            |

**Done when:** log in as Ana, open Tarumã's digital account, add the Pix
feature, fill the brief, and see the ranked lever map.

## Week 4: value ideation and company setup (Mon 11-23 → Sat 11-28)

| Day       | To-do                                                                                                                                                                                                                    | Output                      |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------- |
| Mon 11-23 | Spec for PRD 05 (morning), then the new kinds of card (analogue, benchmark range, option, challenge, question, conflict, risk, next step) with sources and dates; their MCP tools; the analyst panel replacing the inbox | Cards land in the panel     |
| Tue 11-24 | PRD 05: live what-if while a lever is dragged; "keep this value" with a reason; the P&L in the company's lines; computed / found / suggested styles                                                                      | Dragging moves the numbers  |
| Wed 11-25 | PRD 05: the Claude skill rewritten around the new journey; the effect preview on cards (should); a full run with a real Claude                                                                                           | **PRD 05 musts done** |
| Thu 11-26 | Spec for PRD 02 (morning), then registration form and company goals; reading the workbook (sheets, formulas, values) and the MCP tool that gives it to Claude, with flags for hard-coded numbers and hidden sheets       | Workbook readable by Claude |
| Fri 11-27 | PRD 02: the company-setup skill (Claude proposes the profile, each item with its cell); the review screen                                                                                                                | Proposed profile on screen  |
| Sat 11-28 | Fixes from the week                                                                                                                                                                                                      |                             |
|           | Review PRD 06 (product pitch), with the mock of the case page, the dashboard and the Excel sheet                                                                                                                         | PRD `approved`            |
|           | **Checkpoint**                                                                                                                                                                                                     |                             |

**Done when:** on the standard case, end to end: brief → lever map →
Claude's cards land → drag, adopt and keep a value. Tarumã's workbook is
read and its profile proposed.

## Week 5: reconciliation, the pitch and the demo (Mon 11-30 → Sat 12-05)

| Day       | To-do                                                                                                                                                                                                                                         | Output                                   |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| Mon 11-30 | PRD 02: reconciliation line by line against the workbook; sign-off; cases switch to the signed profile                                                                                                                                        | **PRD 02 done**                    |
| Tue 12-01 | Spec for PRD 06 (morning), then the case page with the seven beats, printable to PDF                                                                                                                                                          | Case page                                |
| Wed 12-02 | PRD 06: the Excel sheet in the company's lines, the version stamp, freeze; the dashboard (should)                                                                                                                                             | **PRD 06 done**                    |
| Thu 12-03 | Demo data v2: users (PM, Head of Product, FP&A), the workbook, the brief, a chatbot screen image, pre-seeded analyst cards from real public facts with sources, a pre-proposed profile as fallback. Demo script v2, with a fallback for every live moment | `npm run demo` loads it all; script v2 |
| Fri 12-04 | Rehearsal 1, in English, with a real Claude connected through MCP; fixes                                                                                                                                                                      | Notes on what broke                      |
| Sat 12-05 | Rehearsal 2, in Portuguese                                                                                                                                                                                                                    |                                          |
|           | **Checkpoint**                                                                                                                                                                                                                          |                                          |

**Done when:** two full runs of demo script v2 without fixes.

## Buffer and demo (Mon 12-07 → Thu 12-10)

| Day                    | To-do                                               |
| ---------------------- | --------------------------------------------------- |
| Mon 12-07 → Tue 12-08 | Fixes only, no new features                         |
| Wed 12-09              | Final rehearsal                                     |
| **Thu 12-10**    | Reset the demo data in the morning. **Demo.** |

## Not scheduled: done only if a checkpoint frees time

With five fewer days, these "shoulds" and "coulds" have no slot. They are
picked up, in this order, only if a checkpoint finds time to spare:

1. PRD 05: case progress (R11), risks with owners (R10). (The three
   scenarios, R9, became a must on 11-12.)
2. PRD 06: the tech section (R7).
3. PRD 01: product dashboard KPIs (R5).
4. PRD 03: the "what's missing" list and its ranking (R7, R8).
5. PRD 04: market levers, adding and hiding levers (R5, R6).
6. PRD 02: profile updates (R8).

## Cut decisions at each checkpoint

The cut order itself is in `demo-plan.md`, section 6.

| Checkpoint | If this isn't true                                           | Then                                                                                                  |
| ---------- | ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| Thu 11-05  | PRD 01, PRD 03 and the engine approach are approved          | Week 2 starts by finishing them; the engine build moves to Sat 11-14 and Mon 11-16                    |
| Sat 11-14  | The engine reproduces today's numbers                        | Stop and fix it before anything else; every later screen depends on it                                |
| Sat 11-21  | PRD 01, PRD 03 and PRD 04 are done                           | PRD 02 drops its logic level (structure and parameters only). Login is already a name picker (11-12) |
| Sat 11-28  | Value ideation works end to end, and the profile is proposed | The demo uses the pre-proposed profile; PRD 06 keeps its musts only (case page, Excel sheet, stamp)   |
| Sat 12-05  | Two clean rehearsals                                         | Cut every remaining "should" and "could" that failed in rehearsal                                     |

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
2. **Weeks 3 to 5 have no slack.** If a day slips, Saturday absorbs it; if
   two slip, the checkpoint applies the cut order.
3. **A live part fails on demo day** (Claude, MCP, the web search). Every
   live moment has a pre-seeded fallback, rehearsed in week 5.

## After the demo

Pricing, the payer and go-to-market (goal "validate a business"), Track
back in the story, and the analyst inside the app (option B).
