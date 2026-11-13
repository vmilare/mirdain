# Code summary: U2 evaluator

Written 2026-11-12. The functional design is the operations table in
`../../inception/requirements.md`; each row became one function.

## What was built

| File | Purpose |
|---|---|
| `engineering/codebase/src/model/engine/operations.ts` | The twelve operations, one function each, all returning a monthly series; the arithmetic repeats the original model's order |
| `engineering/codebase/src/model/engine/evaluate.ts` | `evaluateTree`: inputs (every month or by month), nodes computed in U1's order, bounds checked every month; `seriesOf`, `valueIn`; `MAX_HORIZON_MONTHS` |
| `evaluate.test.ts` | Each operation by hand, every refusal, purity |

## Traceability

| Requirement | Code | Test |
|---|---|---|
| FR2 (missing input values) | `checkInputsMatchTree` | "an input with no value", "a value for a node that isn't an input" |
| FR3 (deterministic) | `evaluateTree` | "gives the same digits" |
| FR4 (Decimal only) | `operations.ts` | All tests compare digit strings |
| FR5 (bounds every month) | `checkBound` | "a fraction pushed out of range by a trend, naming the month" |
| FR12 (by-month inputs) | `inputSeries` | "input: one value per month" |

## Deviations from the plan

- `checkTree` now also refuses a sum or product of nothing.
- Operations are dispatched with an exhaustive `switch` (as in U1) rather
  than a lookup table: a table keyed by kind loses TypeScript's narrowing.
  The new concept is the function type `ReadSeries`.
