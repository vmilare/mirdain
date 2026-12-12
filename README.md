# Mírdain

Mírdain helps a product manager at a Brazilian scale-up answer *"Is this
a good idea, and how do I defend it?"*. It turns an initiative into a P&L
case the CFO can audit.

- **Every number comes from a tested financial engine.** AI proposes
  hypotheses, evidence and challenges, but never produces a number.
- **It never says yes or no.** It shows what has to be true and how
  confident we are, and people decide.
- **Finance teaches it the company once,** from the company's past
  statements, and every case is then checked against the company's own
  goals.

Status: a working prototype, built from 2026-10-17 to 2026-12-11.
Everything shown runs on **Tarumã**, a fictional Brazilian payment
institution. Every company, person and figure is made up.

## Start here

**[The delivery report](definitions/02-workplan/delivery-report.md)**
covers what Mírdain is, each stage of the product, one case walked from
start to finish with screenshots, how the AI agents are used, testing,
results, limitations, a handoff for a tech team, and the hours log.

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
Product) or Carla Mendes (Finance). To connect your own Claude through
the MCP server, follow `engineering/codebase/docs/connect-claude.md`. The
demo, with the numbers to expect, is in
`engineering/codebase/docs/demo-script.md`.

## The repository

| Folder | What it holds |
|---|---|
| `definitions/` | What we build, for whom and why: the problem, the Product-Market Fit Pyramid, the PRDs (`05-prds/`), decisions and plans (`02-workplan/`), the brand kit |
| `engineering/` | How we build it: the tech specs, and the code in `codebase/` (the engine in `src/model/`, the API, the MCP server, the web app, the Claude skill, the demo data) |
| `CLAUDE.md` | The project's briefing: vision, principles and code style |

Built by Victor Milare, with Claude Code as pair programmer.
