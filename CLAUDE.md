# CLAUDE.md

Mírdain is a placeholder codename. This file is the short, always-loaded
briefing for working on the project. Detail lives in `definitions/`,
`engineering/` and `learnings/`. Read those when a task needs them.

## Product vision

A web app that helps a product builder at a Brazilian scale-up turn a new
initiative into a P&L case the CFO and investors will fund, and later check
whether the case came true.

What makes it different from a spreadsheet plus a chatbot: every number comes
from a deterministic financial model that is tested and auditable. AI only
proposes hypotheses and challenges. It never produces the numbers.

## Context

- **Phase:** ideation. Platform features are still being defined.
- **Deadline:** a live demo by 2026-12-31. This is an end-of-year side project.
- **Users:** a single user, with no login.
- **Customer:** not yet validated. The current hypothesis is in
  `definitions/03-ideation/1-target-customer.md`.

## Goals

Product goals, meaning what the user can do:
1. Estimate how a new initiative would affect the company's P&L.
2. Test and compare scenarios.
3. Defend the case to the CFO and investors so the initiative gets dedicated
   resources.
4. Compare what was projected against what actually happened (orçado x
   realizado).

Project goals, meaning what this project must achieve:
1. Ship the live demo by 2026-12-31. The plan is in `definitions/02-workplan/`.
2. Base the customer definition on evidence from real product builders and
   CFOs, not on assumptions.
3. Teach the user TypeScript and its ecosystem by building the app.

## Tenets

1. **Only the model produces numbers.** Model code is pure: the same inputs
   always give the same outputs. It has no network calls, no randomness, no AI,
   and it doesn't read the current date. Every calculation has unit tests.
2. **Every assumption can be traced.** Each one has a value, unit, source,
   owner, confidence level (low / medium / high) and last-updated date. Changes
   are added to a history and never overwrite earlier values.
3. **AI suggests, humans decide.** AI output never goes into the model directly.
   A suggestion becomes an assumption only after the user accepts it and gives it
   a human owner. Its source is then recorded as "AI suggestion". There are no
   AI API calls until the AI features are designed.
4. **Projected vs actual is a core feature.** A projection can be frozen as a
   committed version (the "orçado"). Actuals are compared against that frozen
   version, never against the live, editable one.
5. **Money is never stored as a floating-point number.** We use exact decimal
   arithmetic (the library is still to be chosen).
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
CLAUDE.md          This briefing
definitions/       The heart of the project: what we build and why
  01-problem-statement/
  02-workplan/       Plan to the demo, open decisions, decision log
  03-ideation/       Product-Market Fit Pyramid, one file per layer
  04-research/       desk-research/ and customer-research/
  05-prds/           One PRD per feature. Each feeds a tech spec
engineering/       How we build it
  tech_specs/        AI-DLC-style plans, one folder per PRD, plus tech ADRs
  codebase/          The application source code
  test/              Vitest tests
learnings/         The user's learning log: topics/ and build-log.md
```

The flow is: problem statement, then research and ideation, then a PRD, then
`engineering/tech_specs/<intent>/`, then code in `codebase/` with tests in
`test/`.

## Tech stack

- TypeScript for the whole app, React for the UI.
- Vitest for tests (the TypeScript counterpart of pytest).
- Every other choice is made step by step and recorded in
  `engineering/tech_specs/decisions.md`, with a one-line summary here.
- Detail and the reasons for each choice: `engineering/codebase/README.md`.
- Code is hosted in a private GitHub repo: `vmilare/mirdain`.

## Naming

- The product's display name lives in exactly one constant, `APP_NAME`
  (planned location: `engineering/codebase/config/app.ts`). All UI text reads
  it from there. Never hard-code the name anywhere else in the code.
- The lowercase `mirdain` appears only in the repo folder name, the GitHub
  repo name and the `name` field of `package.json`, because none of those can
  read a constant. Renaming the product means changing the constant plus those.
  Folder names stay neutral for the same reason.

## Language and locale

- Code, comments, docs and commit messages are in English.
- Code uses English domain terms (`projected`, `actual`), not Portuguese.
- The UI is in English by default, with an option for Portuguese (pt-BR).
- Every piece of text the user sees comes from translation files, starting with
  the first screen. No UI text is hard-coded.
- Currency is always BRL. Number and date formats follow the selected language.

## How we work (learning mode)

The user knows Python and is learning JavaScript/TypeScript through this project.

- **Default workflow:** Claude explains the concept and outlines the file (its
  purpose, its structure, what each part does). The user types the code. Claude
  then reviews it and explains any problems.
- Claude does not write code files unless the user explicitly asks for it in
  that step. Documentation in `definitions/`, `engineering/tech_specs/` and
  `learnings/` is not code: Claude may draft it when asked.
- For every file, explain in plain language what it does and why it exists.
- Point out what is similar to or different from Python. For example: `const`
  vs a Python variable, `interface` vs `dataclass`/`TypedDict`, `npm` vs `pip`,
  `package.json` vs `pyproject.toml`, Vitest vs pytest.
- When introducing a library, explain what problem it solves, what the
  alternatives are, what the Python equivalent would be, and why we chose it.
  Prefer widely used, well-documented libraries over niche ones.
- Work in small steps, one new concept at a time. Explain every terminal
  command before running it.
- **Code style:**
  - Descriptive names and explicit types.
  - Short functions.
  - Comments that explain *why*, not just what.
  - Prefer a plain `for` loop to chained one-liners.
  - Avoid nested ternaries, clever spreads and `reduce` tricks.

## Keeping the docs current

- **CLAUDE.md:** when a decision lands or the project changes phase, Claude
  updates this file and **tells the user in its reply** what changed and why.
  This file stays short. Detail goes in `definitions/` or `engineering/`.
- **Decisions:** product decisions go in
  `definitions/02-workplan/decision-log.md`. Technical decisions go in
  `engineering/tech_specs/decisions.md`. Open questions are listed in
  `definitions/02-workplan/open-decisions.md`. Until those are decided, don't
  assume an answer to them.
- **Learnings:** when the project uses a new technology, library, tool or
  method, Claude adds or extends a file in `learnings/topics/`. After every
  build step, Claude adds a dated entry to `learnings/build-log.md` saying what
  was built and what was learned.
