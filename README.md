# Mírdain

**Turn a product idea into a P&L case your CFO can audit.**

> 📄 **Start here: [DELIVERY_REPORT.md](DELIVERY_REPORT.md).** The full
> project report: what Mírdain is, each stage PRD by PRD, one case walked
> from start to finish with screenshots, how the AI agents are used,
> testing, results, limitations, a handoff for a tech team, and the hours
> log.

## The project

A product manager at a Brazilian scale-up has an idea and a doubt: *"Is
this a good idea, and how do I defend it?"* To get a squad and a budget,
they have to answer in P&L terms, in the CFO's language. Today they have
poor options:
- **Spreadsheets** calculate but don't record where an assumption came
  from or who owns it.
- **Chatbots** draft fast, but their numbers can't be reproduced or
  audited.
- **FP&A** is trusted but slow, and the PM loses ownership of the case.

Mírdain is a web app, plus an MCP server and a Claude skill, that walks
the PM from the idea to a case Finance can audit:

1. **Company setup.** Finance uploads the company's past statements once.
   The app checks them, proves it can reproduce them, and Finance signs.
   The company's goals become checkable targets.
2. **Brief.** The PM writes rough answers. The AI assistant, Mírdain Bot,
   reads the research and says what's missing.
3. **Value drivers.** What makes the product succeed, ranked by how much
   each metric moves the result, and which of them the feature moves.
4. **Value sizing.** How much it moves them, as goals defended by
   evidence, with break-even and three scenarios.
5. **Pitch.** One case page and an Excel workbook, frozen for approval,
   checked against every company goal and added to the company's
   forecast.

What sets it apart:
- **Every number comes from a tested financial engine.** AI proposes
  hypotheses, evidence and challenges, but never produces a number.
- **It never says yes or no.** It shows what has to be true and how
  confident we are, and people decide.
- **Mírdain Bot runs in the user's own Claude,** through our MCP server.
  Our code makes no AI calls, and nothing the bot proposes counts until a
  person accepts it.

**Status:** a working prototype, built from October to December 2026 for
UC Berkeley Haas. Everything runs on **Tarumã**, a fictional Brazilian
payment institution. Every company, person and figure in the repository
is made up.

## The repository

```
DELIVERY_REPORT.md      The project report: start here
README.md               This page
CLAUDE.md               The project's briefing: vision, principles, code style,
                        how the work is done (read by Claude Code every session)
definitions/            WHAT we build, for whom, and why
  01-problem-statement/   The problem and the product vision
  02-workplan/            Decisions, open questions, plans, the build tracker,
                          the PRD review, and the report's screenshots
  03-ideation/            The Product-Market Fit Pyramid (customer, needs, value
                          proposition, feature set, UX) and the demo scenario
  04-research/            Desk research, and the customer interview guide
  05-prds/                One PRD per stage of the product (01 to 08)
  brand/                  The brand kit: logos, colours, typeface
engineering/            HOW we build it (run npm commands from here)
  tech_specs/             The build plan and one tech spec per PRD
  codebase/
    src/model/              The financial engine: pure, unit-tested, money in decimals
    src/ledger/             Assumptions with source, owner, confidence and history
    src/service/            The use cases, shared by the web app and the MCP server
    src/api/                The web app's API (Express)
    src/mcp/                The MCP server Claude connects to (30 tools)
    src/agent/              Starts the user's Claude in the background
    src/storage/            SQLite storage
    src/io/                 Excel import and export
    web/                    The React web app and the marketing website
    skill/                  The Claude skill Mírdain Bot follows
    demo/                   Builds the fictional company Tarumã
    docs/                   Connecting Claude, and the demo script
  test/                   The test strategy (tests sit next to the code)
```

## Run it

You need Node 24. From `engineering/`:

```bash
npm install
npm test            # 620 tests
npm run typecheck
npm run demo        # builds the fictional company in data/demo.sqlite
npm run api:demo    # terminal 1: the API on port 3001
npm run web         # terminal 2: the app at http://localhost:5173
```

Sign in by picking a name: Ana Souza (PM), Rafael Costa (Head of
Product) or Carla Mendes (Finance). To connect your own Claude through the
MCP server, follow `engineering/codebase/docs/connect-claude.md`. The demo,
with the numbers to expect, is in `engineering/codebase/docs/demo-script.md`.

**Built with** TypeScript, React and Vite, Express, `node:sqlite`,
`decimal.js`, `zod`, `exceljs`, the MCP SDK, and Vitest.

---

Built by Victor Milare, with Claude Code as pair programmer.
