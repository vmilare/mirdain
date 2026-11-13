# Requirements

AI-DLC stage 2.3: Requirements Analysis.

- **Source:** no PRD of its own. The engine serves PRD 02 (R4, R6: profile
  and replay of the past), PRD 04 (R3: ranking levers), PRD 05 (R5, R9:
  live what-if, three scenarios) and PRD 06 (R9: valuation). Decision:
  `../../decisions.md`, 2026-11-12.

## The idea in one paragraph

Today the model is one TypeScript function, `runRetentionCase`, with the
retention case's formulas written into its code. The engine turns those
formulas into **data**: a **driver tree**, a list of **nodes** (customers,
churn, revenue, EBITDA, value), each computed by one operation from a small,
fixed, tested set (sum, product, compound…). One tested **evaluator** runs
any tree month by month. Today's retention case becomes the first tree, the
**standard case**, and must reproduce today's numbers to the last digit.
Later, a company profile (PRD 02) changes which nodes exist and what they
are called, never the code.

## The operations (the closed set)

Every node is either an **input** or one of these operations over other
nodes. Each operation is a few lines of code with its own unit tests. A
tree can only combine them; it can't add new ones.

| Operation | Month value | Used for |
|---|---|---|
| `input` | The scenario's value: one number for every month, or one per month | Every assumption; past months in a replay |
| `constant` | A fixed number, given as text | The `1` in `1 + payroll charge rate` |
| `sum` | a + b + … | Gross revenue, total costs |
| `difference` | a − b | Net revenue, incremental customers |
| `product` | a × b × …, multiplied left to right | Float income = customers × balance × yield |
| `quotient` | a ÷ b (an error if b is zero) | Revenue per customer, from history |
| `trend` | start + slope × (month − 1) | Baseline retention eroding (F13) |
| `compound` | previous month's value × rate; month 0 is the start value | Customers kept: a stock that decays by retention |
| `switch-at` | `before` until a month, `after` from it | Feature users' retention once the feature is live |
| `in-month` | the value in one month, zero in every other | One-off security cost |
| `cumulative` | running total up to this month | Cumulative net impact; payback |
| `present-value` | running total, each month divided by (1 + rate)^month | DCF: NPV of incremental free cash flow |
| `trailing-12` | sum of the last 12 months (fewer at the start) | Annual revenue for EV/Sales |

Inputs plus twelve operations. Adding a thirteenth operation is a code
change with its own tests and an entry in `decisions.md`, never something a
profile can do.

## Functional requirements

| # | From | Requirement | How we'll verify it |
|---|---|---|---|
| FR1 | ADR | A tree is data: nodes with an id, a unit (BRL, customers, rate, months, count) and one operation. The operation is a TypeScript tagged union, so every operation's fields are type-checked | `npm run typecheck`; unit tests |
| FR2 | Tenet 1 | Before running, a tree is checked: every referenced node exists, ids are unique, there are no cycles, every input has a value in every scenario. A bad tree throws a `ModelInputError` naming the node | Unit tests, one per kind of mistake |
| FR3 | Tenet 1 | The evaluator computes every node for months 1…H (H ≤ 120). Same tree and inputs, same digits, every time. No network, randomness, AI or current date | Unit tests; the equivalence test (FR6) run twice |
| FR4 | Tenet 5 | Every value is a `Decimal` (precision 28, half-even, as in `decimal.ts`); nothing passes through a JavaScript `number` except month indexes | Code review; tests compare full digit strings |
| FR5 | Tenet 1 | A node can carry a bound (fraction, non-negative), checked every month, as today's `requireFraction` does for retention pushed out of range by a trend | Unit tests |
| FR6 | Workplan 11-13 | The standard retention tree reproduces `runRetentionCase` exactly: every line of `PnlMonth`, every month, all three Tarumã scenarios. Payback month 16, break-even 0.638 points, R$ 18,625,318.27793997292195973380 cumulative at month 36 | An equivalence test against the old function, kept until U4 deletes it |
| FR7 | Workplan 11-13 | The service, API, MCP server, Excel export and web app run on the engine with no change visible to the user | All 126 existing tests pass; `npm run demo` and the demo script run |
| FR8 | PRD 05 R9 | Each input holds pessimistic, base and optimistic values; the tree runs once per scenario | Unit tests |
| FR9 | PRD 04 R3, R7 | Break-even and payback work on any tree: the value of one chosen input at which a chosen result node first reaches zero by a target month | Unit tests; the retention case's break-even matches today's |
| FR10 | PRD 04 R3 | For each input, the change in a chosen result between its low and high values, the others held at base (what moves the result most) | Unit tests on a three-input tree |
| FR11 | PRD 06 R9 | Valuation nodes in the standard tree: NPV of incremental free cash flow at a monthly discount rate, and trailing-12 incremental revenue × an EV/Sales multiple | Unit tests with hand-worked examples |
| FR12 | PRD 02 R6 | An input can take one value per month (a series), so a profile can replay past months from history | Unit tests |

## Not in this spec

- Reading the company's Excel file, the agent's proposed profile and the
  replay screen (PRD 02's own spec, Thu 11-26). The engine only has to
  accept a tree and a series per input (FR12).
- The lever map screen and its ranking UI (PRD 04, Thu 11-19). The engine
  gives the numbers (FR9, FR10).
- Storing trees in SQLite. The standard tree lives in code for now; a
  company profile is stored with PRD 02.

## Constraints from the tenets

- [x] **Model code is pure, with unit tests (Tenet 1).** The evaluator and
      every operation live in `src/model/engine/`; no imports from storage,
      service or network code.
- [x] **Assumptions can be traced (Tenet 2).** Unchanged: input values
      still come from the ledger. Every computed node traces to its inputs
      through the tree, which the drawer and the Excel sheet can show.
- [x] **AI output never goes into the model directly (Tenet 3).** A profile
      the agent proposes is a suggestion until FP&A signs it (PRD 02); the
      engine only runs signed or standard trees.
- [ ] Tenet 4 (frozen version): not touched. A frozen version keeps the
      tree it was built with (PRD 02's spec).
- [x] **No floating-point money (Tenet 5).** See FR4.
- [ ] UI text: no new UI in this spec. Node labels for screens come from
      translation files, keyed by node id.

## Questions

Decided by Claude as engineering choices the customer can't see (working
agreement 4); say so if you want any of them changed:

- **The switch-over keeps today's function names.** `runRetentionCase`
  becomes a thin adapter: it turns today's inputs into the tree's inputs,
  runs the engine, and maps the result back to `PnlMonth`. The service, API,
  MCP and web code don't change. The old formulas stay only as the
  reference for the equivalence test, then go.
- **The standard tree is written in TypeScript**, as a typed constant, not
  JSON. Type checking catches a misspelled operation; a company profile
  will be JSON checked with zod (PRD 02).
- **Valuation (U6) is built last,** after the switch-over, so the date that
  matters (today's numbers on the new engine) isn't at risk.
