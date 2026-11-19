# Code summary: U2 the bar

> **Revised 2026-11-18:** exceptions and approvals were removed the same day
> (decision log). The Head of Product sets the bar (`requireHeadOfProduct`,
> with `HeadOfProductUser`); the precedence is company, then estimate, then
> the case's own target; a missed bar asks for the PM's justification
> (`missing-service.ts`). The tables `bar_exceptions` and the routes for
> exceptions are gone (schema version 4). What follows describes the first
> build.

## What was built

- **Domain:** company bar, PM estimate, exception (`waiting`, `approved` or `rejected`), the bar in force and its source.
- **Storage:** `company_bar` and `bar_estimates` are only ever added to. In `bar_exceptions`, a decision is written once (`UPDATE ... WHERE status = 'waiting'`), so it can't be overwritten.
- **Service rules:**
  - Only Finance sets the company bar and answers exceptions (`requireFinance`, now an assertion function, with `FinanceUser`).
  - Nobody answers their own request.
  - Only one request waits at a time.
  - An exception needs a company bar and a reason.
  - A PM's estimate only counts while there's no company bar.
  - A bar is 1 to 36 whole months: the case horizon, kept equal to `DEFAULT_CASE_SETTINGS` by a test.
- **The case follows the bar:** `runCase` asks `paybackTargetForCase`. A feature's case uses its bar in force: the newest approved exception, else the company bar, else the estimate, else the case's own target. A case with no feature keeps its own target. `CaseResults` now carries `targetPaybackMonth`.
- **Screen:** the break-even sentence reads the month from the run. The case header no longer shows a target, which would be stale.
- **API:** `GET/PUT /api/company/bar`; `GET /api/features/:id/bar`; `PUT .../bar/estimate`; `POST .../bar/exceptions`; `POST .../bar/exceptions/:exceptionId/answer` with `{ answer: "approve" | "reject", note }`.

## Traceability

| Requirement | Where | Tests |
|---|---|---|
| FR5 the company bar, the estimate | `bar-service.ts` | `bar-service.test.ts`: "the company bar", "a PM's estimate" |
| FR6 exceptions | `bar-service.ts`, `storage/bar.ts` | `bar-service.test.ts`: "an exception"; `app.test.ts`: "the bar" |
| FR7 the bar in force drives the case | `paybackTargetForCase`, `runCase` | "is what a feature's case run is judged against", "the bar in force" |

## Decisions

- **Months count from the case's month 1, when spending starts.** That's how the model already counts payback. For the founder to confirm with FP&A.
- With Carla's bar of 12 months, the Pix case's base payback (month 16) misses the bar. That's the mock's story: Ana asks for 18.
