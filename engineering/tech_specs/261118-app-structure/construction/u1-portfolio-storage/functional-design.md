# Functional design: U1 portfolio storage

AI-DLC stage 3.1. Covers FR1, FR2, FR3 and FR12's storage.

## Entities

| Entity | Fields | Notes |
|---|---|---|
| `Company` | name, legal type, created on | One per database file: the table allows only the row with id 1 |
| `Product` | id, name, description, kind (`existing` / `hypothetical`), created on, created by | `ProductDetails` = `Pick<Product, "name" \| "description">`, the part a rename changes |
| `Feature` | id, product id, initiative id (its case), name, description, created on, created by | `FeatureDetails` = `Pick<Feature, "name" \| "description">` |
| `User` | id, name, role (`administrator` / `member`), added on, added by, removed on, removed by | `NewUser` = `Omit<User, "removedOn" \| "removedBy">`: a user being added hasn't been removed |
| `MetricInput` | product id, month (`YYYY-MM`), key, value (`Decimal`), source, entered on, entered by | Keys: active users, new users, churned users, revenue, cost to serve, acquisition spend, NPS |

Who did something (`created_by`, `added_by`, `entered_by`) is stored as the
person's **name**, as the ledger already does with `changed_by`. Their user
row is never deleted, so the name always matches someone who existed.

The implementation-status table comes with U6, where its list of steps is
introduced.

## Business rules

1. **Names are required.** Product, feature and user names are trimmed and
   can't be empty. The storage layer receives them already checked (the
   service checks them in U2 and U3); the tables refuse empty text with a
   `CHECK` as a last line of defence.
2. **Two current users can't share a name.** A partial unique index on
   `users(name)` where `removed_on IS NULL`. A removed user's name can be
   given to someone new.
3. **Removing a user only marks the row.** `removed_on` and `removed_by` are
   filled once; removing an already-removed user changes nothing.
4. **A feature has exactly one case, and a case belongs to at most one
   feature.** `features.initiative_id` is `UNIQUE` and references
   `initiatives(id)`.
5. **Metric inputs are only added.** A new value for the same product,
   month and key is a new row; the newest row is the current value, older
   rows are its history (tenet 2).
6. **The schema has a version.** `PRAGMA user_version` is 2 (version 1 was
   the prototype, which never set it).

## Behavior

| Situation | Result |
|---|---|
| A new, empty file | The schema is created and the version set to 2 |
| A file at version 2 | Opens as it is |
| A file with tables but version 0 (made before this spec) | `OutdatedDatabaseError`: "made by an older version of the app; delete it, or run `npm run demo` for the demo file" |
| A file at a version newer than 2 | `OutdatedDatabaseError` naming both versions |
| `saveCompany` twice | The second call replaces the first: still one row |
| `insertUser` with the name of a current user | SQLite's unique-index error (the service turns it into a `ConflictError` in U2) |
| `readCurrentMetricInputs` | One input per month and key, the newest, ordered by month then key |
