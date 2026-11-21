# Technical decisions (ADR log)

Newest at the top. It's the counterpart of AI-DLC's `decisions.md`. Product
decisions live in `definitions/02-workplan/decision-log.md`. Open technical
questions are in `plan.md`, section 7.

Format for each entry:

```
### YYYY-MM-DD: <decision>
- Context: what forced the decision
- Options: what we considered
- Decision: what we chose
- Why: the reason, including learning value
- Consequences: what this makes easier or harder
```

---

### 2026-11-20: The model also runs in the browser, for live what-if
- **Context:** PRD 05, R5: dragging a feature assumption must move payback
  and the P&L "at once", and save nothing. Until now the web app imported
  only types from the server (`wire.ts`); every number came over HTTP.
- **Options:** (a) call the API on every slider move; (b) call it on
  release only; (c) run the same model module in the browser.
- **Decision:** (c). The web app imports the pure model
  (`src/model/`, `src/ledger/case-inputs.ts`) and runs the base scenario
  with the dragged values on top (`web/src/what-if.ts`). Saving still goes
  through the API ("Keep this value", with a reason). Scenarios, value and
  card effects stay computed on the server.
- **Why:** the model is pure by design (core principle 1): no network, no
  date, no randomness, so it runs anywhere. Measured: 0.35 ms per 36-month
  run, 12 ms for the break-even search, well under a frame. (a) would make
  every move a round trip; (b) loses "feel which assumptions matter". A
  test checks the browser's results equal the server's exactly. Learning
  value: one module, two runtimes.
- **Consequences:** model code must stay free of Node-only imports (it is
  today); decimal.js ships to the browser (about 30 kB). Numbers on screen
  are still the model's, never the screen's.

### 2026-11-18: A brief's files live in SQLite and reach Claude as MCP content
- **Context:** PRD 03 lets the PM attach screens and research, and the PM's
  Claude must read them. The PRD named "can MCP hand Claude a PDF?" as its
  main risk.
- **Options:** files in a folder beside the database, or BLOBs inside it;
  for PDFs, our own text extraction (a new library such as `pdfjs-dist`) or
  the file itself as an MCP embedded resource.
- **Decision:** files are BLOBs in the `attachments` table, type checked
  from their first bytes, 5 MB at most. `get_attachment` returns an image
  as MCP image content, text as text, and a PDF as an embedded resource
  (`blob`, base64). No PDF library.
- **Why:** one file to copy, back up and rebuild, already shared by the API
  and the MCP server. A real test passed on 2026-11-18: Claude Desktop read
  a two-page PDF from `get_attachment`, including a word printed only on
  page 2 and a table.
- **Consequences:** the database grows with each file (fine for a demo).
  Another MCP client may not read embedded PDFs; if one matters, add text
  extraction then.

### 2026-11-17: The web app takes the approved mock's look
- **Context:** PRD 01, R9 says the look matches the approved mock (white and
  ruby, after Attio). The app still had the prototype's green-on-grey look
  and a top bar.
- **Options:** fonts from Google Fonts, as the mock loads them, or bundled
  with the app through Fontsource (`@fontsource-variable/inter`,
  `@fontsource/jost`); negatives in red, or in parentheses.
- **Decision:** a sidebar shell (brand, cases, name/language/theme), the
  mock's colour tokens with light and dark themes and a System/Light/Dark
  switch (`web/src/theme.ts`), fonts bundled through Fontsource, and
  negatives in parentheses in both languages (`web/src/format.ts`).
- **Why:** the demo runs on a laptop and must look right offline; Fontsource
  is the usual npm way to self-host open fonts. Ruby is the control colour,
  so a red number would read as a button or an alarm; parentheses are how a
  CFO reads a P&L. `Intl`'s accounting sign does this in English only.
- **Consequences:** two new dependencies. The sidebar is where PRD 01's
  My Products, My Company and My Settings will go.

### 2026-11-12: The engine is a driver tree described as data
- **Context:** the engine must adapt to a company (PRD 02), rank levers by
  their effect (PRD 04), run three scenarios (PRD 05) and value the result
  (DCF, EV/Sales). Company setup now reads past statements, not the
  company's budget formulas (decision log, 2026-11-12).
- **Options:** (A) free-text formulas, as read from Excel, parsed and
  evaluated; (B) a few fixed, tested templates chosen by settings; (C) a
  driver tree stored as data, whose nodes use a closed set of tested
  operations (sum, product, cohort retention…).
- **Decision:** C. Today's retention model becomes the first tree (the
  standard case). A company profile says which nodes exist, maps them to
  the company's P&L lines and fills their values from history. Each input
  holds pessimistic / base / optimistic values; the tree runs once per
  scenario. Goals select a branch; valuation nodes sit on top.
- **Why:** no formula parsing is needed now that the input is history (A's
  risk, no gain). B can't take a valuation layer or a company's extra line
  without new code. C keeps every operation unit-tested (tenet 1) while the
  structure stays configuration. Learning value: tagged unions and
  recursion.
- **Consequences:** must reproduce today's numbers exactly (payback month
  16, break-even 0.638 points, R$ 18,625,318 at month 36) before anything
  is built on it. The spec defines the operations, the node shape and the
  statements' line structure.

### 2026-11-12: Charts with Recharts, sliders in hand-drawn SVG
- **Context:** the lever map, the case and the pitch need charts; the lever
  sliders need custom drawing (range, break-even line, today's value).
- **Options:** Recharts; Chart.js (canvas); Visx (low-level); SVG for
  everything.
- **Decision:** Recharts for charts; hand-drawn SVG React components for
  the sliders.
- **Why:** Recharts is the most widely used React chart library, draws SVG
  and is built from React components, so it sits beside our own SVG.
  Canvas is harder to style piece by piece; Visx means more code.
- **Consequences:** one new dependency. Chart colours come from the design
  tokens; ruby never colours a number.

### 2026-11-12: Fonts installed locally; design tokens as CSS variables
- **Context:** the new look follows Attio (decision log, 2026-11-12), whose
  interface uses Inter. The mock loads IBM Plex from Google Fonts.
- **Options:** a Google Fonts link; fonts installed from npm.
- **Decision:** Inter from npm (Fontsource) for the interface and every
  number (tabular figures); Jost, the brand font from the brand kit, for
  page titles and the wordmark (its woff2 files and licence are in
  `definitions/brand/website/assets/fonts/`); JetBrains Mono for code-like
  values. Tokens are CSS variables carried over from the mock, with the
  brand kit's ruby and neutrals (`definitions/brand/brand/tokens.css`).
- **Why:** same effort as a link, no dependence on the venue's wifi, and a
  tool that holds company financials doesn't call a third party on every
  page load. Attio's reading serif (Tiempos) is a paid font, so it isn't
  used.
- **Consequences:** fonts ship with the app bundle.

### 2026-11-12: Users in the local SQLite file; sign-in by name for now
- **Context:** every change must be signed by a user (PRD 01); passwords
  were deferred (decision log, 2026-11-12).
- **Options:** passwords and sessions now; a users table with a name picker.
- **Decision:** a `users` table in the shared SQLite file, chosen from a
  picker. Password hashing and sessions only if week 5's buffer allows.
- **Why:** owners need users now; passwords add nothing the demo shows.
- **Consequences:** the API must not trust the picker for anything beyond
  the demo; this is local-only until passwords land.

### 2026-11-03: AI stays in the user's Claude for now (option A)
- **Context:** the product vision puts a visual analyst with chat inside the
  web app. Today AI runs in the user's Claude through the skill and the MCP
  server, and our code makes no AI API calls (2026-10-29).
- **Options:** (A) keep AI in Claude, with briefs and suggestions rendered
  in the web app; (B) call an AI API from our own code, inside the web app;
  (C) render our visuals inside Claude with MCP Apps.
- **Decision:** A for the implementation and the 2026-12-10 demo. B is the
  vision's target, to be decided again later with its own ADR.
- **Why:** A is built and tested, needs no API key, billing or AI code of
  our own, and keeps the demo scope inside five weeks.
- **Consequences:** analyst briefs need a way to reach the web app, through
  MCP tools that store them as suggestions or evidence. The web app renders
  them; it never generates them. Moving to B later means adding an AI
  client behind the same service layer, so the model, ledger and inbox
  don't change.

### 2026-11-03: New work follows an adapted version of AWS AI-DLC
- **Decision:** from the next feature on, each PRD becomes an intent in
  `tech_specs/YYMMDD-label/`, built from `_template/`. `plan.md` stays as the
  record of the first prototype (B0-B8).
- **Options:** keep extending `plan.md`, adapt AI-DLC as templates, or
  install the `awslabs/aidlc-workflows` framework.
- **Why:** it gives a repeatable path from PRD to code, with approval gates,
  without a second toolchain to learn on top of TypeScript.

### 2026-11-03: `engineering/` is the code project, and tests stay next to code
- **Decision:** `package.json`, the lock file and the TypeScript, Vite and
  Vitest configs move to `engineering/`. Source goes to `engineering/codebase/`.
  Local data goes to `engineering/data/` (git-ignored). Tests stay beside
  the files they check.
- **Options:** configs at the repo root; tests moved to a separate `test/`
  folder, like Python's `tests/`.
- **Why:** the repo root holds only `CLAUDE.md` and the four folders.
  Co-located tests are the TypeScript norm and need no import rewrites.
- **Consequences:** every `npm` command runs from `engineering/`. Claude's MCP
  setup uses `engineering/codebase/src/mcp/main.ts` and `engineering/data/`.
  The learning exercises run with `npm run learn:test`.

### 2026-10-29: Libraries for the prototype
- **Decision:** `decimal.js`, `zod`, `node:sqlite`, `express`,
  `@modelcontextprotocol/sdk`, React + Vite, `react-i18next`, `exceljs`.
- **Why:** the reasons are in `plan.md`, section 2.

### 2026-10-29: One local SQLite file for storage
- **Options:** browser storage, or a small local server with SQLite.
- **Why:** the MCP server and the web app must read the same data, and
  browser storage can't be shared with the MCP server.

### 2026-10-29: Displayed money is rounded half-even, at display time only
- **Why:** rounding inside the model would change results. P&L cells show
  whole reais, and assumption values show cents (`web/src/format.ts`).

### 2026-10-17: TypeScript for the whole app, React for the UI, Vitest for tests
- **Why:** the user is learning TypeScript through this project. Vitest is
  the TypeScript counterpart of pytest. The detailed reasoning wasn't written
  down at the time.
