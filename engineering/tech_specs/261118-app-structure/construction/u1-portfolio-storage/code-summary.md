# Code summary: U1 portfolio storage

AI-DLC stage 3.5. Written 2026-11-18.

## What was built

| File | Purpose |
|---|---|
| `engineering/codebase/src/domain/portfolio.ts` | Types: `Company`, `Product`, `Feature`, `User`, `MetricInput`; `ProductDetails` and `FeatureDetails` (`Pick`), `NewUser` (`Omit`) |
| `engineering/codebase/src/io/schemas.ts` | New schemas: `isoMonthSchema`, `productKindSchema`, `userRoleSchema`, `metricKeySchema` |
| `engineering/codebase/src/storage/database.ts` | Five new tables, the partial unique index on current users' names, `SCHEMA_VERSION` = 2, `prepareSchema`, `OutdatedDatabaseError` |
| `engineering/codebase/src/storage/portfolio.ts` | Company (save, read), products and features (insert, read, list, rename) |
| `engineering/codebase/src/storage/users.ts` | Insert, read, list current, mark removed |
| `engineering/codebase/src/storage/product-metrics.ts` | Add a metric input; read the current one per month and key |
| `database.test.ts`, `portfolio.test.ts`, `users.test.ts`, `product-metrics.test.ts` | 24 tests |

## Traceability

| Requirement | Code | Test |
|---|---|---|
| FR1 (company, products, features) | `portfolio.ts`, the tables | `portfolio.test.ts` |
| FR2 (users, soft removal, unique current names) | `users.ts`, `users_current_name` | `users.test.ts` |
| FR3 (schema version) | `prepareSchema` | `database.test.ts` |
| FR12 (metric inputs, append-only) | `product-metrics.ts` | `product-metrics.test.ts` |

## Results

226 tests pass (24 new); `npm run typecheck` is clean; `npm run demo`
rebuilds its file at schema version 2.

## Deviations from the plan

- The implementation-status table moves to U6, with its list of steps, so
  U1 has the five tables the unit list names.
- `updateFeatureDetails` was added beside `updateProductDetails`, for
  symmetry; nothing calls it yet.
- `npm run api` on an old `data/cases.sqlite` now stops with
  `OutdatedDatabaseError`. That file only holds prototype test data; delete
  it.
