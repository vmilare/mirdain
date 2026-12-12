# Implementation plan

How we get from discovery to a working demo by **2026-12-10**. The product
decisions behind it are in `definitions/` (start with
`definitions/02-workplan/decision-log.md` and
`definitions/03-ideation/4-feature-set.md`). The demo case is Tarumã's "Pix
through the chatbot" (`definitions/03-ideation/demo-scenario.md`).

Written 2026-10-29. Update it as we go: tick blocks, record changes. Moved
here from `docs/plan.md` on 2026-11-03. Code paths below (`src/`, `web/`…)
are relative to `engineering/codebase/`, and every `npm` command runs from
`engineering/`.

## 1. What we are building

Three thin surfaces over one core:

```
  PM in Claude ──(skill: "work backwards")──► MCP server ─┐
                                                          │  read case, run model,
                                                          │  PROPOSE suggestions
                                                          ▼
  PM / CFO in browser ──► Web app (React) ──► API ──► Ledger + Storage (SQLite)
                                                          │
                                                          ▼
                                                   Model (pure functions)
```

- **Model:** pure functions that turn inputs into numbers. No I/O, no dates,
  no AI, no randomness (core principle 1). Fully unit tested.
- **Ledger:** assumptions, their evidence and history, suggestions, frozen
  versions. It decides *what* goes into the model; the model only computes.
- **Storage:** one SQLite file on the PM's machine. Both the MCP server and
  the web app read and write it, which is why browser storage can't work.
- **MCP server:** tools Claude calls. It can read the case and run the model.
  It can only *propose*: no tool accepts a suggestion (core principle 3).
- **Skill:** written instructions for Claude: how to work backwards from the
  PM's question, and which tools to call in which order.
- **Web app:** where the PM reviews and accepts suggestions, sees the P&L,
  scenarios and break-even, freezes a version and tracks actuals.

## 2. Tech choices (proposed, to confirm)

| Need | Choice | Python equivalent | Why |
|---|---|---|---|
| Exact money math | `decimal.js` | `decimal.Decimal` | Supports the rates, powers and division a P&L needs; widely used. Values are stored as text, never as floats (core principle 5) |
| Checking outside data (`unknown`) | `zod` | `pydantic` | The standard in TypeScript; the MCP SDK uses it for tool inputs too |
| Database | `node:sqlite` (built into Node) | `sqlite3` | No extra package; SQLite is one file, easy to back up and reset |
| HTTP API | `express` | Flask | The most documented Node web framework |
| MCP server | `@modelcontextprotocol/sdk` | `mcp` Python SDK | Official SDK |
| UI | React + Vite | — | React is decided; Vite is the standard dev server and build tool for it |
| Translations | `react-i18next` | `gettext` / Babel | Most used i18n library for React; English and pt-BR files from screen one |
| Excel | `exceljs` | `openpyxl` | Reads and writes .xlsx; maintained on npm |
| Tests | Vitest | pytest | Decided |

**Where the demo runs:** on the founder's laptop (web app + MCP server
connected to Claude Desktop or Claude Code). No hosting, no login. Hosting
is a later decision.

## 3. Folder layout

Everything below lives in `engineering/codebase/`. `package.json` and the
configs are in `engineering/`, and the local databases are in
`engineering/data/` (git-ignored).

```
src/
  config/app.ts        APP_NAME (the only place the product name lives)
  model/               pure calculations + *.test.ts next to each file
  domain/              shared types: Assumption, Evidence, Suggestion, Initiative...
  ledger/              retention template, confidence suggestion, mismatch flags, model inputs
  storage/             SQLite: schema, reads, writes (append-only history)
  io/                  zod schemas for anything from outside; Excel import/export
  service/             every operation (run, change, inbox, freeze, actuals); API and MCP call these
  api/                 Express server for the web app
  mcp/                 MCP server and its tools (read, run, propose; never accept)
web/
  src/                 React screens and components
  locales/             en.json, pt-BR.json
skill/initiative-case/ the Claude skill (SKILL.md); setup in docs/connect-claude.md
demo/                  Tarumã's fictional data, loaded with one command
docs/                  connect-claude.md (Claude setup), demo-script.md (the demo run)
```

The rule that keeps this simple: **`model/` imports nothing from the other
folders.** Everything else may import the model.

## 4. The model for the demo (retention template, F19)

Monthly, over a horizon of N months. Every input is an assumption in the
ledger.

**Inputs:** active customers at month 0; baseline monthly retention and its
monthly trend; share of customers using the chatbot; adoption of chatbot Pix;
retention gain among feature users; average balance and yield kept; card
spend and interchange rate; Pix conversations per user and AI cost per
conversation; Pix value per user and loss rate; squad monthly cost and
payroll-charge factor; revenue tax rate; one-off security cost.

**Outputs, per month:** customers with and without the initiative,
incremental customers, each revenue and cost line, net impact, cumulative
impact. **Plus:** payback month, and the **break-even retention gain** (the
smallest gain that pays back within the target months; found by a fixed
number of bisection steps, so it's deterministic).

**Modeling choices made in B1 (2026-10-29, to confirm with the founder):**

- **Monthly**, horizon from 1 to 120 months (demo: 36).
- **Launch month** is an input. Before it, both worlds are identical and only
  the squad and one-off security costs run, so payback includes build time.
- **Only customers active at month 0 are followed.** New customers would
  arrive in both worlds alike; leaving them out understates the gain.
- **The retention gain is a constant number of points** on top of the
  (possibly eroding) baseline, applied to feature users from launch.
- **Feature users = active customers × chatbot user share × Pix adoption**,
  all at once at launch (no adoption ramp yet).
- **Yield on balances is a monthly rate** (the share of the balance kept as
  income each month), so the model never converts annual to monthly.
- **Revenue counts customers active at the end of each month.**
- **The one-off security cost lands in month 1.** The squad runs every month.
- **Payroll charges are a rate on top of squad cost** (0.8 = +80%) and may
  exceed 100%.
- **Revenue taxes are one combined rate on gross revenue.** No income tax
  (IRPJ/CSLL), no discounting (NPV) yet: this is a contribution view.
- **Nothing is rounded inside the model.** Rounding to cents happens only
  when a value is shown or exported.

**Scenarios:** pessimistic, base and optimistic values per assumption; the
model runs once per scenario.

**Frozen version and actuals:** a frozen version is a stored, read-only copy
of inputs and outputs. Actuals are compared month by month against it, never
against the live case. The model builds the frozen copy (`freezeProjection`)
and the comparison (`compareWithActuals`); storing it is B3's job. Any P&L
line can be tracked; the date is passed in by the caller.

**Break-even (B2):** 50 bisection steps between a gain of 0 and the largest
valid gain. If each retained feature user loses money after taxes, there is
no break-even, and the result says so instead of searching.

## 5. Blocks

The work is split into blocks, not weeks. A block is done when its "done
when" is true and its tests pass, however long that takes. Blocks run in
order; each one only needs the blocks listed in "Needs". The deadline
(2026-12-10) stays, so if blocks run long we use the cut order below.

| Block | Goal | Needs | Features | Done when |
|---|---|---|---|---|
| B0 | Foundations | — | — | Folders, `APP_NAME`, decimal helpers, domain types; tests run |
| B1 | Model core | B0 | F1, F13, F19 | Retention bridge, eroding baseline and monthly P&L for the Tarumã case, all tested |
| B2 | Model: test the idea | B1 | F3, F14, F4, F5 | Scenarios, payback, break-even, freeze, actuals comparison, all tested |
| B3 | Ledger + storage + API | B2 | F2, F7, F21 | Assumptions with history and evidence, confidence mismatch flag, suggestion inbox, saved in SQLite, served by the API |
| B4 | Web app, first screens | B3 | F2, F7, F21 | Assumption cards, inbox (accept/reject), P&L table; English + pt-BR. **First working prototype: interviews can start** |
| B5 | MCP + skill | B3 | F10, F12, F18, F19, F20, F22 | From Claude: ask the Pix question, get suggestions in the inbox, run the model |
| B6 | Defend and track screens | B4 | F3, F14, F4, F5, F16 | Scenarios and break-even view, freeze button, actuals entry, Excel export and baseline import |
| B7 | Demo data and polish | B5, B6 | F9 (if time) | Tarumã's fictional research, internal data and baseline loaded with one command; demo script |
| B8 | Rehearsal | B7 | — | Full demo run twice without fixes |

B4 and B5 both need only B3, so their order can be swapped if we want to see
the Claude side first.

**Progress:** tick a block here when it's done, with the date.

- [x] B0 (2026-10-29) · [x] B1 (2026-10-29) · [x] B2 (2026-10-29) · [x] B3 (2026-10-29) · [x] B4 (2026-10-29) · [x] B5 (2026-10-29) · [x] B6 (2026-10-29) · [x] B7 (2026-10-29, without F9) · [ ] B8

**B7 notes:** the demo loads with `npm run demo` (case, evidence, history,
seven inbox suggestions, `data/taruma-baseline.xlsx`); the fictional research
is in `demo/research/`; the run is in `engineering/codebase/docs/demo-script.md`. F9 (one-page CFO
summary) was not built; the Defend tab plus the Excel export cover most of it.

**B8 is folded into the five-week plan** (2026-11-03, `definitions/02-workplan/workplan.md`): today's demo is rehearsed once in week 1 as a safety net, and demo script v2 twice in week 5.

**B8 (rehearsal)**, as first planned, needs the founder: two full runs of `engineering/codebase/docs/demo-script.md`
with a real Claude client connected through MCP.

**Cut order if late** (from `definitions/03-ideation/4-feature-set.md`,
updated 2026-11-03): deck (F25) → lever flags (F24) → Excel import (F16) →
risk register (F20) → case page (F25) → portfolio (F8).

## 6. How we work on each step

1. Claude writes the code and its tests, in small steps, following the code
   style in `CLAUDE.md`.
2. Each step adds **one new concept** to the day's learning log
   (`learnings/learning_log_YYYY-MM-DD.md`). Concepts already in an earlier
   log are not repeated; Claude links to them instead.
3. Claude explains each terminal command before running it.
4. Tests pass before a step counts as done. Commits only when the founder asks.

## 7. Open technical questions

- [ ] Confirm the tech choices in section 2.
- [x] Rounding rule for displayed money: half-even, at display time only
      (`web/src/format.ts`), never inside the model. P&L cells show whole
      reais; assumption values show cents.
- [ ] How the web app shows that a number came from a frozen version vs the
      live case.
- [ ] Hosting, after the demo.
