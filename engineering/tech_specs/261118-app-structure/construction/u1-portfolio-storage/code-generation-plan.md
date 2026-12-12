# Code-generation plan: U1 portfolio storage

AI-DLC stage 3.5. Claude writes the code and its tests, one step at a time.

## Steps

### Step 1: `engineering/codebase/src/domain/portfolio.ts`
- [x] Done
- **Purpose:** the types for company, product, feature, user and metric
  input.
- **Structure:** interfaces for the entities; unions for kind, role and
  metric key; `ProductDetails`, `FeatureDetails` and `NewUser` built with
  `Pick` and `Omit`.
- **New concept:** `Pick` and `Omit`, types made from part of another type.
- **Test:** none of its own; the checker uses it, and the storage tests
  build values of each type.

### Step 2: `engineering/codebase/src/io/schemas.ts` (additions)
- [x] Done
- **Purpose:** zod schemas for the new unions and for a month as `YYYY-MM`.
- **New concept:** none.

### Step 3: `engineering/codebase/src/storage/database.ts`
- [x] Done
- **Purpose:** the five new tables, the partial unique index, and the
  schema version check.
- **Structure:** `prepareSchema(database)` split out of `openDatabase`, so
  a test can run it on a database it set up by hand;
  `OutdatedDatabaseError`.
- **Test:** `database.test.ts`: new file, current file, old file, newer file.

### Step 4: `engineering/codebase/src/storage/portfolio.ts`
- [x] Done
- **Purpose:** save and read the company; insert, read, list and rename
  products; insert, read and list features.
- **Test:** `portfolio.test.ts`.

### Step 5: `engineering/codebase/src/storage/users.ts`
- [x] Done
- **Purpose:** insert, read and list users; mark one removed.
- **Test:** `users.test.ts`, with rules 2 and 3.

### Step 6: `engineering/codebase/src/storage/product-metrics.ts`
- [x] Done
- **Purpose:** add a metric input; read the current one per month and key.
- **Test:** `product-metrics.test.ts`, with rule 5.
