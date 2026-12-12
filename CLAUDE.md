# CLAUDE.md

Mírdain is the product's name (decided 2026-11-12). This file is the short,
always-loaded briefing. Detail lives in `definitions/` (what and why),
`engineering/` (how) and `learnings/` (the learning log). Read the relevant
one before a task.

## Product vision

A web app, plus an MCP server and a Claude skill, that helps a PM at a
Brazilian scale-up answer "Is X a good idea, and how do I defend it?". It
turns the answer into a P&L case the CFO can audit, and later checks whether
the case came true.

What makes it different from a spreadsheet plus a chatbot: every number comes
from a deterministic financial model that is tested and auditable. AI only
proposes hypotheses and challenges. It never produces the numbers. The product
never answers yes or no. It shows what has to be true, and how confident we
are, and the PM decides.

**The journey** (vision, 2026-11-03):

0. **Company setup** (optional, once, led by Finance): an agent reads the
   company's past 24 months in Excel (income statement, balance sheet, cash
   flow, operating figures) and writes a company profile for our same tested
   engine, plus up to 3 strategic goals. It adapts configuration, never code;
   the profile counts only once the engine replays the company's past months
   and Finance signs it (decided 2026-11-12).
1. **Brief**, shaped by Olsen's pyramid. Core, needed to model: company,
   customer, need, value proposition and the ask (rough answers are
   fine). Optional at any point: the change (Figma, screens) and
   research; when missing, the analysis goes on.
2. **Value drivers** (once "Map"; renamed 2026-11-30): what makes the
   product succeed, its key metrics (domain, market, company) ranked by how
   much they move its result and traced to their sources; then which of
   them the feature moves, up or down, as hypotheses from the brief's goal,
   the analyst or the PM, each confirmed by the PM. The model says whether
   each helps or hurts the result. The feature's own assumptions attach to
   them in Value sizing (decided 2026-11-04). During Value drivers and Value sizing the app is a visual thinking
   partner: a mini analyst that researches the web and shows distilled
   briefs, charts and implementation examples beside the case, easy to chat
   with. Computed, found and suggested content look different.
3. **Value sizing** (once "Iterate" or "ideation"; renamed 2026-11-30):
   how much each confirmed driver moves. Per driver, the model shows
   what's at stake (break-even), the analyst brings evidence (studies,
   analogues, the company's data) and makes a first draft of the goals
   and costs, shown in place; the PM tweaks it with the model and keeps
   it. A goal is by default reach × effect, a frame the analyst can
   adapt, and cites its evidence (decided 2026-12-02, PRD 05 section R). The app takes over
   with sourced analogues, options,
   challenges, questions, conflicts and next steps. Each shows its effect on
   the numbers; the PM adopts, adapts or dismisses. AI is creative about
   ideas, never about numbers.
4. **Defend:** one story in three formats (case page, deck, Excel).
5. **Track:** the frozen version against actuals.

Full vision: `definitions/01-problem-statement/product-vision.md`.

## Context

- **Phase:** first working prototype built (blocks B0-B7 on 2026-10-29).
  The financial model became an engine on 2026-11-12: a driver tree
  described as data, with today's case as its standard tree
  (`engineering/tech_specs/261112-engine/`).
  The app has the approved mock's look (2026-11-17). Built so far: the
  marketing website (PRD 07, 2026-11-17) and the app structure (PRD 01,
  2026-11-18: company, products, features, users with PM, Head of Product and Finance roles,
  implementation status, product metrics) and the product brief (PRD 03,
  2026-11-18: core answers with history, screens and research read by Claude,
  and "what's still missing", whose closed gaps record the analysis) and the
  value drivers (PRD 04, "lever map" until 2026-11-30: the product's key
  metrics ranked by their 36-month contribution, the analyst's ranges, and
  the feature's drivers with their direction) and value sizing (PRD 05,
  "value ideation" until 2026-11-30; rebuilt on 2026-12-02 as goals with
  evidence: the PM's rollout, a goal per confirmed driver as reach × effect
  or the analyst's frame, evidence cards, costs, the band check and
  break-even, on the product's model; live what-if in the browser, three
  scenarios with value) and the product pitch (PRD 06, built 2026-12-02
  ahead of review: the case page in seven beats, printable; the Excel
  workbook; versions frozen for approval) and company setup (PRD 02,
  2026-12-02 ahead of review: Finance uploads the past statements, the
  app checks them and replays revenue, Finance signs the profile the cases
  then use). Company's tabs were redesigned on 2026-12-03: Overview, Financial
  statements (the three on one page), Company projections (a pro forma
  with revenue as the anchor and each feature's case switched on or off,
  cash burn and runway, the company's valuation on it), Company
  setup (five steps: upload, checks, what the cases take, sign, the
  company's goals); users moved to a new Settings tab; the Goals tab went
  on 2026-12-04. The company's goals
  (2026-12-04): written in plain words by the Head of Product, translated
  by the analyst into at most three checkable goals, accepted by Finance,
  checked on Company projections; products and features show pro or against,
  and a feature against a goal needs its PM's review before its pitch is
  frozen. The payback bar went the same day: the goals are the only
  targets, and a feature's case must pay back by the main goal's month.
  The company forecast (2026-12-04): after its pitch, the PM or the Head
  of Product adds a feature to the forecast with a frozen version, or
  takes it out; only features in the forecast can be switched on in
  Company projections. Features › Hypothetical went the same day. A feature's journey is its page's only menu.
  Products like Features (2026-12-04): All products in blocks (sold
  today, with each product's own P&L; not sold yet), the product page's
  own P&L and features in analysis and analyzed; a product's own P&L lines
  (the product team proposes, Finance accepts), and a feature's money
  lands on its product's lines in Company projections. A new product
  (2026-12-04) starts with its launch case and a launch plan (its key
  metrics before it has figures, each sourced); the case runs the same
  journey from a zero baseline (nothing without it, the plan with it),
  joins the forecast and becomes the product's own P&L. The pitch deck's
  standard storyline (15 slides for Finance) is drafted in
  `definitions/05-prds/pitch-deck-storyline.md`. Demo-ready on
  2026-12-04: demo data v2 (with Tarumã Investments frozen and in the
  forecast, and a fallback that also uploads the statements), the demo
  script v2 (`engineering/codebase/docs/demo-script.md`, website to
  Company projections, with expected numbers), the pitch workbook's
  "Company P&L lines" sheet, the pro forma's Excel export, the MCP tools
  for the statements and the launch plan, and the website's screenshots
  retaken. On 2026-12-11 the founder reviewed every PRD's open items
  (`definitions/02-workplan/prd-review-2026-12-11.md`): the analyst is
  now **Mírdain Bot** (built from `APP_NAME`) and works on the company's
  full context; setup becomes self-serve from the company's own Excel,
  which the bot maps and Finance accepts (template as fallback); the case
  page gets a dashboard, a tech section, a standalone HTML and a
  PowerPoint export (wireframe:
  https://claude.ai/artifact/Hwee2hkd68nxcJmTmt4TLj); Finance records its
  approval on the frozen version. The delivery report for the evaluator,
  which doubles as the tech team's handoff, is
  `definitions/02-workplan/delivery-report.md`. Next: settle the
  wireframe, a run with a real Claude, then the build round in the
  report's backlog (section 9.6). Scope, build order and cut order:
  `definitions/02-workplan/demo-plan.md`. Since 2026-11-18 the plan is an
  ordered list of steps with no dates, only the demo's: the build tracker
  (`demo-build-tracker.html`, published at
  https://claude.ai/artifact/Bz1r7TkgNJZDGeQZ56HWgC). `workplan.md` keeps
  the earlier dated plan. Track is not in the demo. Customer interviews start in parallel.
- **Deadline:** a live demo by 2026-12-10. The demo runs locally on the
  founder's laptop. Hosting comes after it.
- **Customer (working hypothesis):** the user is the PM, the champion is the
  Head of Product, and the CFO is the final approver. Who pays is open.
  Details: `definitions/03-ideation/1-target-customer.md`.
- **Main use case:** an initiative on an **existing product**. The model
  projects incremental impact against a baseline ("do nothing"). Brand-new
  products are also in scope (2026-11-17): their case is their own P&L,
  from a zero baseline (PRD 08).
- **App structure (2026-11-17; Company's tabs 2026-12-03):** Company
  (overview, financial statements split by product, company projections:
  pro forma, cash burn and runway, valuation, with the goals followed
  on it; company setup, where the goals are set), Products (All products: sold today and not sold yet, each with its own
  P&L, its own P&L lines, metrics and features), Features (all features in two blocks, in analysis
  and analyzed, each grouped by product with the analyzed base cases
  totalled; a feature added to the company forecast after its pitch opens
  in Company projections) and Settings (users, since
  2026-12-03). An
  implementation runs from the brief to financial approval.
  A feature's journey is its page's only menu, starting at the brief
  (the idea merged into it, 2026-11-30), and each step must be
  finished before the next opens (2026-11-20).
- **Demo:** Tarumã, a fictional Brazilian payment institution, launching Pix
  through its in-app AI chatbot. Its statements show a funded scale-up
  narrowing its losses: about 32 months of runway (2026-12-04). Details:
  `definitions/03-ideation/demo-scenario.md`.
- **Interfaces:** a single-page marketing website for the Haas evaluator
  (PRD 07; contact: Victor Milare, victor.milare@berkeley.edu), a web app
  (review, defend to the CFO, track) and an MCP server plus a Claude skill
  (AI reasoning in the user's own Claude). The web app and the MCP server
  are thin layers over the same model and storage. In the vision, the analyst
  and its chat move into the web app (see tenet 3).
- **Users:** a few named users, one company. The product team acts and
  Finance reads (2026-11-18): **PM** (builds cases), **Head of Product**
  (also writes the company's goals and adds and removes users) and
  **Finance** (reads everything, changes nothing). No approvals: a feature
  that works against a company goal carries its PM's review. They sign
  in by picking their name; passwords come last, only if time allows
  (decided 2026-11-12). They are the PM, the Head of Product and FP&A. The CFO doesn't log in and
  gets the case as a pitch (decided 2026-11-04). Finance's one exception: in company setup it
  uploads the statements and signs the profile (2026-12-02), accepts
  the company's goals the Head of Product wrote, and accepts or declines
  the P&L lines the product team proposes (2026-12-04), and records its
  decision on a frozen pitch (2026-12-11).

## Goals

Product goals, meaning what the PM can do:

1. Estimate how a new initiative would affect the company's P&L.
2. Test and compare scenarios.
3. Defend the case to the CFO and investors so the initiative gets dedicated
   resources.
4. Compare what was projected against what actually happened (orçado x
   realizado).

Project goals:

1. **Validate a business** (decided 2026-10-19), not build a portfolio piece.
   Real customer conversations, our own pricing and go-to-market matter.
2. Ship the live demo by 2026-12-10.
3. Teach the user TypeScript and its ecosystem by building the app.

## Tenets

1. **Only the model produces numbers.** Model code is pure: the same inputs
   always give the same outputs. It has no network calls, no randomness, no AI,
   and it doesn't read the current date. Every calculation has unit tests.
2. **Every assumption can be traced.** Each one has a value, unit, source,
   owner, confidence level (low / medium / high) and last-updated date. Changes
   are added to a history and never overwrite earlier values. Important
   assumptions are grounded in evidence: which customer, which need, and what
   evidence (guess, benchmark, expert, interviews, customer behavior,
   historical data). The tool suggests a confidence level from the evidence;
   the owner sets it. See F7 in `definitions/03-ideation/4-feature-set.md`.
3. **AI suggests, humans decide.** AI output never goes into the model
   directly. Our code makes no AI API calls: AI runs in the user's own Claude,
   through the skill and our MCP server, and its output lands in a suggestion
   inbox in the web app. A suggestion becomes an assumption only after the
   user accepts it and becomes its owner. Its source is then recorded as "AI
   suggestion". The app may *start* the user's own Claude (Claude Code, in
   the background, on their computer) when a feature enters value sizing;
   it still calls no AI itself (decided 2026-12-02). *Where AI runs* (decided 2026-11-03): the vision has the
   analyst inside the web app (option B), but the implementation and the
   demo keep AI in the user's Claude (option A). Moving to B needs its own
   decision and ADR.
4. **Projected vs actual is a core feature.** A projection can be frozen as a
   committed version (the "orçado"). Actuals are compared against that frozen
   version, never against the live, editable one.
5. **Money is never stored as a floating-point number.** We use `decimal.js`.
   Model code imports it only through `src/model/decimal.ts`. Values are
   stored as text.
6. **Demo data is fictional.** It uses made-up BRL figures and never any real
   company's data.
7. **No Tolkien imagery, names or lore** anywhere in the product, with one
   exception: the name Mírdain itself (founder's call, 2026-11-12, against
   the trademark risk logged in the decision log). Nothing else from
   Tolkien: no other names, places, quotes or imagery.
8. **Simple over clever.** Readable code beats short code.

## Working agreements

1. **Market and customer come first.** Every product decision starts with who
   the customer is, what problem they have, and why they would pick this over
   a spreadsheet plus a chatbot. Every proposed feature must state its reason
   from the customer's point of view.
2. **Claude pushes back.** When there is a good reason (customer evidence,
   financial correctness, scope vs deadline, technical risk), Claude challenges
   the user's ideas: it explains why and proposes an alternative. Claude does
   not agree just to agree. The user makes the final call.
3. **Learning is a goal of the project.** The user is learning
   JavaScript/TypeScript and its libraries by building this.
4. **When these conflict:** decisions about what to build and for whom follow
   the customer. Engineering choices the customer cannot see follow learning
   value, as long as the result stays simple.

## Folder structure

```
CLAUDE.md            This briefing
definitions/         What we build, for whom, and why
  01-problem-statement/
  02-workplan/         Workplan, open decisions, decision log
  03-ideation/         Product-Market Fit Pyramid (layers 1-5), demo scenario
  04-research/         desk-research/ and customer-research/ (interviews)
  05-prds/             One PRD per feature (from now on)
  brand/               Brand kit: logos, colours, Jost, starter landing page
engineering/         How we build it. package.json lives here
  tech_specs/          plan.md (blocks B0-B8), AI-DLC templates, tech ADRs
  codebase/            src/, web/, demo/, skill/, docs/ (Claude setup, demo script)
  test/                Test strategy. Tests live next to the code they check
  data/                Local SQLite databases (git-ignored, never commit)
learnings/           Daily learning logs and exercises/ (local only: git-ignored, never on GitHub)
```

## Tech stack and commands

- TypeScript everywhere. React + Vite for the UI. Vitest for tests.
- Libraries (decided 2026-10-29): `decimal.js` (money), `zod` (checking
  outside data), `node:sqlite` (storage), `express` (API),
  `@modelcontextprotocol/sdk` (MCP), `react-i18next`, `exceljs`. Reasons are
  in `engineering/tech_specs/plan.md`, section 2.
- Storage: one local SQLite file, shared by the web app and the MCP server.
- **Run every command from `engineering/`:**
  - `npm test` runs Vitest. `npm run typecheck` runs `tsc --noEmit`, because
    Vitest strips types without checking them.
  - `npm run demo` loads the fictional case. `npm run api:demo` plus
    `npm run web` start the app. `npm run mcp:demo` starts the MCP server.
  - `npm run learn:test` runs the exercises in `learnings/exercises/`.
  - Claude setup: `engineering/codebase/docs/connect-claude.md`. Demo run:
    `engineering/codebase/docs/demo-script.md`.
- Code is hosted in a public GitHub repo: `vmilare/mirdain` (since
  2026-12-11, with `learnings/` removed from its history). The earlier
  private repo, with the old pull requests, is `vmilare/mirdain-archive`.

## Naming

- The product's display name lives in exactly one constant, `APP_NAME`, in
  `engineering/codebase/src/config/app.ts`: "Mírdain". All UI text reads it
  from there. Never hard-code the name anywhere else in the code.
- The brand kit (logos, colours, Jost, a starter landing page) is in
  `definitions/brand/`; the app's logo files are in
  `engineering/codebase/web/public/brand/`. Use the logo files as they are:
  no recolouring or stretching.
- The lowercase `mirdain` appears only in the repo folder name, the GitHub
  repo name, the `name` field of `package.json` and the brand kit's file
  names. Folder names stay neutral.

## Language and locale

- Code, comments, docs and commit messages are in English.
- Code uses English domain terms (`projected`, `actual`), not Portuguese.
- The UI is in English by default, with an option for Portuguese (pt-BR).
- Every piece of text the user sees comes from translation files
  (`codebase/web/locales/`). No UI text is hard-coded.
- Currency is always BRL. Number and date formats follow the selected
  language. Displayed money is rounded half-even, at display time only.

## How we work (learning mode)

The user knows Python and is learning JavaScript/TypeScript through this project.
Explain concepts directly, on their own terms. **Don't compare them with
Python** (the user's preference, 2026-11-03).

- **Default workflow (since 2026-10-29):** Claude writes the app's code and
  its tests in small steps, following `engineering/tech_specs/plan.md`. With
  each step, Claude adds the **one new concept** that step introduces to the
  day's learning log. Concepts already covered in an earlier log are not
  repeated: Claude links to them instead.
- The user can still ask to type a file themselves. Then Claude outlines it
  and reviews it.
- For every file, explain in plain language what it does and why it exists.
- When introducing a library, explain what problem it solves, what the
  alternatives are, and why we chose it.
  Prefer widely used, well-documented libraries over niche ones.
- Work in small steps, one new concept at a time. Explain every terminal
  command before running it.
- **Learning log:** `learnings/learning_log_YYYY-MM-DD.md`, using the date the
  topic was learned. Edit that day's file if it exists, otherwise create it.
  Each topic gets a plain-language explanation and examples. Each block of code built gets a "code map" section (what was
  built, file by file). Open exercises go at the end of the file.
- **Code style:**
  - Descriptive names.
  - Annotate every type explicitly; never rely on inference. This covers
    variables, constants, parameters (callback parameters too), return types
    and `catch (error: unknown)`. The only exception is the loop variable in
    `for (const item of items)`, which TypeScript doesn't allow to be
    annotated. Claude flags missing annotations in reviews.
  - Short functions.
  - Comments that explain *why*, not just what.
  - Prefer a plain `for` loop to chained one-liners.
  - Avoid nested ternaries, clever spreads and `reduce` tricks.
  - Named functions are `function` declarations, not arrow functions stored
    in a `const`. Arrow functions are only for short callbacks passed to
    another function (`find`, `filter`, React event handlers).
  - Use `const` by default; use `let` only when the value is reassigned.
  - No `any`. Data from outside (JSON, CSV uploads) is typed `unknown` and
    checked before it reaches the model, so a bad value can't slip into a
    calculation unnoticed.
  - `interface` for object shapes (`User`, `Assumption`, `Scenario`);
    `type` for everything else (unions like `Confidence`, tuples, aliases).
  - Arrays are always written `T[]` (`string[]`, `Assumption[]`), never
    `Array<T>`. Union item types need parentheses: `(string | number)[]`,
    because `string | number[]` means "a string or an array of numbers".
  - Tests live next to the code they check (`decimal.ts` beside
    `decimal.test.ts`).

## Keeping the docs current

- **CLAUDE.md:** when a decision lands or the project changes phase, Claude
  updates this file and **tells the user in its reply** what changed and why.
  This file stays short. Detail goes in `definitions/` or `engineering/`.
- **Decisions:** product decisions go in
  `definitions/02-workplan/decision-log.md`. Technical ones go in
  `engineering/tech_specs/decisions.md`. Open questions are listed in
  `definitions/02-workplan/open-decisions.md`. Don't assume an answer to them.
- **Progress:** tick blocks in `engineering/tech_specs/plan.md`, section 5.
  **Always keep the build tracker current, without being asked** (founder,
  2026-11-18): the moment a step is done (a spec approved, a build step
  working, a PRD's "done when" checked), tick it in the tracker's shared
  database (collection `progress`, document = the step id, data
  `{ done: true, at: "YYYY-MM-DD" }`) and say so in the reply. Step ids are
  in `definitions/02-workplan/demo-build-tracker.html`.
- **Learnings:** with each build step and each new technology, Claude updates
  the day's learning log.
