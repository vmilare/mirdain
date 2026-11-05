# Case Lab: implementation plan

Applied Agentic AI Independent Study, Fall B 2026. Victor Milare.
Condensed from the internal workplan (`workplan.md`) and demo plan
(`demo-plan.md`).

## 1. Goal

Ship a working live demo of Case Lab by **Thursday 2026-12-10**. In about
15 minutes, a fictional Brazilian payment company, Tarumã, goes from its own
Excel budget model to a business case the CFO can audit. The case is for
launching Pix payments through the company's in-app chatbot.

The demo must show four things:

1. **The tool learns the company.** An agent reads the company's
   spreadsheet, and the tool proves it reproduces the spreadsheet's numbers.
2. **A short brief is enough to start.**
3. **The AI thinks with the PM.** The analyst agent brings examples,
   options and risks, and each one shows its effect on the numbers before
   the PM adopts it.
4. **Every number holds up.** Every number is computed by a tested model,
   every fact has a source, and every assumption has a named owner.

## 2. Where the project stands

- **Done (2026-10-17 to 2026-10-29):** problem definition, target customer,
  demo scenario with desk research, and a first working prototype. The
  prototype has a tested financial model, storage, an API, a web app, an
  MCP server, a Claude skill and demo data (about 5,900 lines of
  TypeScript with tests).
- **Done (2026-11-03):** the product vision and six product requirement
  documents (PRDs), one per stage of the user's journey.
- **Next:** rework the model so it can adapt to any company, then build
  the six stages.

## 3. The agentic architecture

| Component | Role | Guardrail |
|---|---|---|
| **Financial model** | Turns assumptions into the P&L, payback and break-even | Pure, deterministic code with unit tests. No AI, no network calls, no randomness |
| **Analyst agent** (Claude, through an MCP server and a Claude skill) | Reads the brief, maps the assumptions the P&L depends on, researches comparable launches and benchmarks, challenges weak assumptions | Its output lands as a sourced suggestion. It enters the model only after the PM accepts it and becomes its owner |
| **Setup agent** (Claude, through the same MCP server) | Reads the company's Excel model, formulas included, and proposes a company profile: P&L lines, parameters, formulas | The profile counts only once it reproduces the spreadsheet line by line and Finance signs it off |
| **Development agent** (Claude Code) | Writes the code and tests, step by step | Every piece goes through a written spec that I approve before code starts |

The AI runs in the user's own Claude, not inside the app. The app makes no
AI API calls. The web app and the MCP server share one local database.

**Stack:** TypeScript, React, Node.js, SQLite, the Model Context Protocol
SDK, Vitest for tests.

## 4. Method

- **One PRD per stage, then a spec, then the build.** Each spec lists the
  technical requirements and units of work. I approve it before any code
  is written.
- **Mock first.** A clickable HTML mock of each stage's screens comes
  before the React work, so design changes are cheap.
- **Weekly checkpoint every Saturday:** a click-through of the week's work
  against its "done when". Anything that doesn't work is fixed or cut
  before the next week starts.
- **A fixed cut order.** Five weeks are tight for six stages, so the order
  in which features are cut is decided in advance. The core of the demo is
  never cut: brief, lever map, analyst suggestions with live what-if, the
  case page and the Excel export.

## 5. Milestones

No work from Friday 11-06 to Wednesday 11-11.

| Week | Dates | Focus | Done when |
|---|---|---|---|
| 1 | Tue 11-03 → Thu 11-05 | Agree what to build: vision, PRDs, screen mocks, technical decisions, choice of how the model adapts to a company | First two PRDs approved with their mock; technical decisions logged; first two specs approved |
| 2 | Thu 11-12 → Sat 11-14 | **The adaptable financial model** | It reproduces the prototype's numbers exactly, and the current demo still runs on it |
| 3 | Mon 11-16 → Sat 11-21 | **App structure, Brief, Map:** login, company and products, the brief, the ranked lever map | Log in as the PM, open the product, write the brief and see the levers ranked by impact |
| 4 | Mon 11-23 → Sat 11-28 | **Iterate and Company setup:** the analyst agent's suggestion cards, live what-if, the setup agent reading the Excel model | End to end on the standard case: brief → map → the agent's suggestions arrive → drag, adopt and keep a value. The company's workbook is read and its profile proposed |
| 5 | Mon 11-30 → Sat 12-05 | **Reconciliation, Defend, demo data:** profile checked against the workbook, the case page and Excel export, two rehearsals with a live Claude | Two full runs of the demo script without fixes |
| Buffer | Mon 12-07 → Wed 12-09 | Fixes only, final rehearsal | |
| **Demo** | **Thu 12-10** | Live demo | |

Track (comparing the approved case against actual results) is part of the
product but comes after the demo.

## 6. Deliverables

1. **The live demo** on 2026-12-10, with its demo script.
2. **The code** in a private GitHub repository, with unit tests for every
   calculation.
3. **The design documents:** the product vision, six PRDs, the specs and
   the decision logs.
4. **The hours log**, updated at the end of each working day, with the
   date, the hours and what was done. Hours are measured from the
   timestamps of the Claude Code sessions.

## 7. Main risks

| Risk | Mitigation |
|---|---|
| The adaptable model (week 2) is the hardest piece, and every later week depends on it | Built first. It must reproduce the prototype's numbers before anything is built on it |
| Weeks 3 to 5 have no slack | Saturdays absorb a lost day. If two days slip, the cut order applies |
| A live part fails on demo day (Claude, MCP, web search) | Every live moment has a pre-loaded fallback, rehearsed in week 5 |
