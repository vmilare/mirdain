# test/

The test strategy. **The tests themselves live next to the code they check**:
`codebase/src/model/decimal.ts` is tested by
`codebase/src/model/decimal.test.ts`. That's the usual TypeScript practice,
and this layout was decided in `engineering/tech_specs/plan.md` (2026-10-29)
and confirmed on 2026-11-03.

## Where tests are

| Area | Tests | What they protect |
|---|---|---|
| `codebase/src/model/` | `*.test.ts` beside each calculation | Every number (tenet 1). Fixtures in `model/fixtures/`, helpers in `model/test-helpers.ts`. |
| `codebase/src/ledger/`, `service/`, `io/`, `api/`, `mcp/` | One test file per area | History, the inbox, Excel, the API, and that no MCP tool can accept a suggestion |
| `codebase/web/src/` | `format.test.ts`, `translations.test.ts` | BRL formatting per language, and that en and pt-BR have the same keys |
| `codebase/demo/` | `load-demo.test.ts` | The demo loads as the script expects |
| `learnings/exercises/` | `rectangle.test.ts` | Learning exercises (run with `npm run learn:test`) |

## Rules

- Every calculation in `codebase/src/model/` has unit tests (tenet 1).
- Tests never use the current date, randomness or the network. They're
  deterministic, like the model they test.
- Use fictional BRL figures only (tenet 6).
- `npm run typecheck` is part of "tests pass": Vitest strips types without
  checking them.

## Python comparison

| pytest | Vitest |
|---|---|
| `def test_x():` | `it("x", (): void => { ... })` |
| `assert a == b` | `expect(a).toBe(b)` |
| `pytest` | `npx vitest run` |
