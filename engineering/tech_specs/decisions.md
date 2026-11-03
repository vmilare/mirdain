# Technical decisions (ADR log)

Newest at the top. It's the counterpart of AI-DLC's `decisions.md`. Product
decisions live in `definitions/02-workplan/decision-log.md`. Open technical
questions are in `plan.md`, section 7.

Format for each entry:

```
### YYYY-MM-DD: <decision>
- Context: what forced the decision
- Options: what we considered (with the Python equivalent, if any)
- Decision: what we chose
- Why: the reason, including learning value
- Consequences: what this makes easier or harder
```

---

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
- **Why:** the reasons and Python equivalents are in `plan.md`, section 2.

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
