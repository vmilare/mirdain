# CLAUDE.md

Mírdain is a placeholder codename. This file is the short, always-loaded
briefing. Detail lives in `definitions/` (what and why), `engineering/` (how)
and `learnings/` (the learning log). Read the relevant one before a task.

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

## Context

- **Phase:** first working prototype built (blocks B0-B7 on 2026-10-29). Next:
  rehearse the demo (B8) and start customer interviews. Status is in
  `engineering/tech_specs/plan.md`, section 5.
- **Deadline:** a live demo by 2026-12-31. The demo runs locally on the
  founder's laptop. Hosting comes after it.
- **Customer (working hypothesis):** the user is the PM, the champion is the
  Head of Product, and the CFO is the final approver. Who pays is open.
  Details: `definitions/03-ideation/1-target-customer.md`.
- **Main use case:** an initiative on an **existing product**. The model
  projects incremental impact against a baseline ("do nothing").
- **Demo:** Tarumã, a fictional Brazilian payment institution, launching Pix
  through its in-app AI chatbot. Details:
  `definitions/03-ideation/demo-scenario.md`.
- **Interfaces:** a web app (review, defend to the CFO, track) and an MCP
  server plus a Claude skill (AI reasoning in the user's own Claude). Both are
  thin layers over the same model and storage.
- **Users:** a single user, with no login.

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
2. Ship the live demo by 2026-12-31.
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
   suggestion".
4. **Projected vs actual is a core feature.** A projection can be frozen as a
   committed version (the "orçado"). Actuals are compared against that frozen
   version, never against the live, editable one.
5. **Money is never stored as a floating-point number.** We use `decimal.js`.
   Model code imports it only through `src/model/decimal.ts`. Values are
   stored as text.
6. **Demo data is fictional.** It uses made-up BRL figures and never any real
   company's data.
7. **No Tolkien imagery, names or lore** anywhere in the product.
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
engineering/         How we build it. package.json lives here
  tech_specs/          plan.md (blocks B0-B8), AI-DLC templates, tech ADRs
  codebase/            src/, web/, demo/, skill/, docs/ (Claude setup, demo script)
  test/                Test strategy. Tests live next to the code they check
  data/                Local SQLite databases (git-ignored, never commit)
learnings/           Daily learning logs and exercises/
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
- Code is hosted in a private GitHub repo: `vmilare/mirdain`.

## Naming

- The product's display name lives in exactly one constant, `APP_NAME`, in
  `engineering/codebase/src/config/app.ts`. It's currently a placeholder,
  "Case Lab". All UI text reads it from there. Never hard-code the name
  anywhere else in the code.
- The lowercase `mirdain` appears only in the repo folder name, the GitHub
  repo name and the `name` field of `package.json`, because none of those can
  read a constant. Folder names stay neutral for the same reason.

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

- **Default workflow (since 2026-10-29):** Claude writes the app's code and
  its tests in small steps, following `engineering/tech_specs/plan.md`. With
  each step, Claude adds the **one new concept** that step introduces to the
  day's learning log. Concepts already covered in an earlier log are not
  repeated: Claude links to them instead.
- The user can still ask to type a file themselves. Then Claude outlines it
  and reviews it.
- For every file, explain in plain language what it does and why it exists.
- Point out what is similar to or different from Python. For example: `const`
  vs a Python variable, `interface` vs `dataclass`/`TypedDict`, `npm` vs `pip`,
  `package.json` vs `pyproject.toml`, Vitest vs pytest.
- When introducing a library, explain what problem it solves, what the
  alternatives are, what the Python equivalent would be, and why we chose it.
  Prefer widely used, well-documented libraries over niche ones.
- Work in small steps, one new concept at a time. Explain every terminal
  command before running it.
- **Learning log:** `learnings/learning_log_YYYY-MM-DD.md`, using the date the
  topic was learned. Edit that day's file if it exists, otherwise create it.
  Each topic gets a plain-language explanation, examples and the comparison
  with Python. Each block of code built gets a "code map" section (what was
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
- **Learnings:** with each build step and each new technology, Claude updates
  the day's learning log.
