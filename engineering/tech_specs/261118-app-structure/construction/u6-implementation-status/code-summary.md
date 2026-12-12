# Code summary: U6 implementation status

AI-DLC stage 3.5. Written 2026-11-18.

## Design notes

- **One list of steps**, `IMPLEMENTATION_STEPS` (`as const`), in journey
  order: idea → brief → lever map → ideation → pitch → approved by the CFO.
  The step type, the zod schema and the screens are all read from it.
- **Moves are only added** to `status_changes`; the newest is current. A
  feature moves one step at a time, either way, signed by whoever moved it
  (decision log, 2026-11-18). Past either end is a 409.
- **A new feature starts at "idea"** in the same transaction that creates
  it and its case. A feature with no moves (made before this unit) reads
  as "idea" since the day it was proposed.
- **Features only, for now.** An existing product is already sold, so its
  journey doesn't apply; the table's `subject_kind` is ready for PRD 08's
  hypothetical products.
- The demo's Pix feature was proposed on 10-20 and reached "brief" on
  10-27.
- A new table didn't need a new schema version: `CREATE TABLE IF NOT
  EXISTS` adds it to a version-2 file. The comment on `SCHEMA_VERSION` now
  says when a bump is needed.

## What was built

| File | Purpose |
|---|---|
| `engineering/codebase/src/domain/portfolio.ts` | `IMPLEMENTATION_STEPS`, `ImplementationStep`, `StatusChange`, `ImplementationStatus` |
| `engineering/codebase/src/storage/database.ts`, `status.ts` | The `status_changes` table; append and read |
| `engineering/codebase/src/service/status-service.ts` | `stepBeside`, `startFeatureStatus`, `getFeatureStatus`, `moveFeature` |
| `engineering/codebase/src/service/portfolio-service.ts` | `FeatureSummary` (feature + current step) in every product summary; full status in `FeatureView` |
| `engineering/codebase/src/api/app.ts` | `POST /api/features/:id/status` |
| `engineering/codebase/src/mcp/server.ts` | `list_portfolio` gives each feature's step |
| `engineering/codebase/web/src/components/Journey.tsx` | `Journey` (feature page), `StepMeter` (product page) |
| Tests | `status-service.test.ts` (7), `app.test.ts` (+1) |

## Traceability

| Requirement | Code | Test |
|---|---|---|
| FR11 (status, history, moves) | `status-service.ts`, route, `Journey.tsx` | `status-service.test.ts`; `app.test.ts`; screenshots: Pix shows "Brief since Oct 27, 2026" |

## Results

272 tests pass (8 new); typecheck clean.
