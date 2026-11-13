# Build and test

AI-DLC stage 3.6. Run after U1-U6, 2026-11-12.

## How to build and run

From `engineering/`:

- `npm test -- --run`: every test once (Vitest).
- `npm run typecheck`: the type check (`tsc --noEmit`), since Vitest strips
  types without checking them.
- `npm run demo`, then `npm run api:demo` and `npm run web`: the demo on the
  new engine.

## Test results

- **Date:** 2026-11-12
- **Command:** `npx vitest run`, `npm run typecheck`
- **Result:** passed. 20 test files, 200 tests (126 before the engine);
  typecheck clean.

## Requirements coverage

| Requirement | Covered by | Status |
|---|---|---|
| FR1 | `tree.test.ts`, typecheck | ✓ |
| FR2 | `check-tree.test.ts`, `evaluate.test.ts` | ✓ |
| FR3 | `check-tree.test.ts`, `evaluate.test.ts` (purity) | ✓ |
| FR4 | every engine test compares digit strings | ✓ |
| FR5 | `evaluate.test.ts`, `standard-retention-tree.test.ts` | ✓ |
| FR6 | golden master, 7 cases | ✓ |
| FR7 | all 126 earlier tests, demo test | ✓ |
| FR8 | `scenarios-and-payback.test.ts`, demo test (three scenarios) | ✓ |
| FR9 | `results.test.ts`, `break-even.test.ts` | ✓ |
| FR10 | `results.test.ts` | ✓ |
| FR11 | `valuation.test.ts` | ✓ |
| FR12 | `evaluate.test.ts` (by-month input) | ✓ |
