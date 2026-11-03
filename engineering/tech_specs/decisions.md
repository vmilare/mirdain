# Technical decisions (ADR log)

Append-only. Newest at the bottom. It's the counterpart of AI-DLC's
`decisions.md`. Product decisions live in
`definitions/02-workplan/decision-log.md`. Open technical questions (the money
library, storage, hosting) are in `definitions/02-workplan/open-decisions.md`.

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

### 2026-10-17: TypeScript for the whole app, React for the UI
- **Decision:** TypeScript everywhere, React for the UI.
- **Why:** it's recorded in `CLAUDE.md`. The user is learning TypeScript
  through this project. The detailed reasoning wasn't written down at the
  time.

### 2026-10-17: Vitest for tests
- **Decision:** Vitest.
- **Why:** it's the TypeScript counterpart of pytest. The detailed reasoning
  wasn't written down at the time.

### 2026-11-03: Code and tests in sibling folders
- **Decision:** source code in `engineering/codebase/`, tests in
  `engineering/test/`, with a mirrored folder layout.
- **Options:** sibling folders (like a Python `src/` + `tests/` layout), or
  test files next to the code (`foo.ts` + `foo.test.ts`), which is common in
  TypeScript projects.
- **Why:** the user's choice. It's familiar from Python projects and keeps the
  production code free of test files.
- **Consequences:** tests import from `../codebase/...`. Vitest needs its
  `include` setting pointed at `test/` when we scaffold.
