# test/

Vitest tests. The folder layout mirrors `../codebase/`. For example,
`codebase/model/revenue.ts` is tested by `test/model/revenue.test.ts`.

## Rules

- Every calculation in `codebase/model/` has unit tests (Tenet 1).
- Test cases come from the worked examples in each unit's
  `functional-design.md`.
- Tests never use the current date, randomness or the network. They're
  deterministic, like the model they test.
- Use fictional BRL figures only (Tenet 6).

## Python comparison

| pytest | Vitest |
|---|---|
| `def test_x():` | `test("x", () => { ... })` |
| `assert a == b` | `expect(a).toBe(b)` |
| `pytest` | `npx vitest` |
