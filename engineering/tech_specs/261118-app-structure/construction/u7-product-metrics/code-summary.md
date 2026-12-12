# Code summary: U7 product metrics

AI-DLC stage 3.5. Written 2026-11-18.

## Design notes

- **Every number comes from the model** (tenet 1): `src/model/metrics.ts`
  holds one pure function per formula, `Decimal` in and out. The service
  only picks the latest month, finds last month's base, and says which
  inputs are missing.
- **Six cards for the latest month:** new users, churned users and NPS as
  entered, with their source; revenue per active user, LTV and CAC
  computed, each opening to its formula and the inputs it used.
- **Per-user figures divide by the month's average base,** halfway between
  last month's end and this month's end. That needs last month's figures;
  without them, the card says so.
- **LTV** is PRD 01's formula: margin × retention^t ÷ (1 + d)^t summed over
  H months, with the standard d = 1.2% a month and H = 36 until Finance
  signs its own (PRD 02). A test reproduces PRD 01's worked example
  (R$ 4.50, 97.5% → about R$ 91) and another checks the loop against the
  closed form of a geometric series.
- **A gap is shown, never hidden:** a missing input makes a dashed card
  naming what it needs; a figure the model refuses (no new users for CAC)
  shows the model's reason.

## What was built

| File | Purpose |
|---|---|
| `engineering/codebase/src/model/metrics.ts` | `averageActiveUsers`, `revenuePerActiveUser`, `marginPerActiveUser`, `monthlyRetention`, `predictedLtv`, `customerAcquisitionCost`; the standard LTV settings |
| `engineering/codebase/src/service/metrics-service.ts` | `getProductMetrics`: the six cards, their inputs and gaps |
| `engineering/codebase/src/api/app.ts` | `GET /api/products/:id/metrics` |
| `engineering/codebase/web/src/components/MetricsSection.tsx` | The tiles on the product page |
| `engineering/codebase/web/src/format.ts` | `formatMonth` |
| Tests | `metrics.test.ts` (11), `metrics-service.test.ts` (7), `app.test.ts` (+1), `format.test.ts` (+1) |

## Traceability

| Requirement | Code | Test |
|---|---|---|
| FR12 (inputs) | U1's storage; the demo's 12 months | `product-metrics.test.ts`, `load-demo.test.ts` |
| FR13 (computed by the model) | `model/metrics.ts` | `metrics.test.ts`, hand-worked and against a closed form |
| FR14 (product page) | `MetricsSection.tsx` | `metrics-service.test.ts`; screenshots in both languages and themes |

## Results

292 tests pass (20 new); typecheck clean; `vite build` passes.

## Deviations from the plan

- **Margin is revenue minus cost to serve, with no revenue taxes:** they
  aren't an input yet; company setup (PRD 02) brings the P&L lines. So the
  demo's Digital account shows a margin of R$ 5.20 and an LTV of R$ 105,
  not PRD 01's illustrative R$ 4.50 and R$ 91 (which include taxes). The
  demo script's card wording should follow the screen.
- An LTV value was first expected as 105.01 in a test; an independent
  check in Python gave 105.0177…, so the test now expects 105.02.
