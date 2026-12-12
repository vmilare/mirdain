# Units of work

AI-DLC stage 2.7: Units Generation.

One new TypeScript or web concept per unit, not repeated from earlier
learning logs (checked against the logs of 10-29 to 11-17).

## Units

| Unit | Kind | What it does | Stories | New concept |
|---|---|---|---|---|
| **U1 portfolio storage** | library | Domain types for company, product, feature, user and status step; the five new tables; storage functions with zod-checked rows; the schema version check (FR1 to FR3, FR12 storage) | S2, S3, S4 | `Pick` and `Omit`: a "new product" type built from `Product` |
| **U2 signed requests** | library | Express middleware that reads `X-User-Id`, finds the user and attaches them to the request (401 otherwise); every write route signs with that user's name; the `changedBy` / `addedBy` / `by` fields go; user management in the service, with the administrator and last-administrator rules (FR5, FR6) | S1, S2 | Express middleware: a function that runs before the routes |
| **U3 portfolio service, API, MCP and demo data** | library | Products and features in the service and API; adding a feature creates its case in one transaction; `list_portfolio` in the MCP server; the demo loader with Tarumã's users, products, Pix feature and 12 months of inputs (FR8, FR9, FR15, FR16) | S3, S4, S7 | Optional chaining `?.` and nullish coalescing `??` |
| **U4 sign-in and shell** | ui | The router (three paths, back and forward), the sign-in list, sign out, the new sidebar, and the header on every request (FR4, FR7) | S1, S3 | The History API: `pushState` and the `popstate` event |
| **U5 pages** | ui | Company page (details, users with add and remove for the administrator, empty states for PRD 02), products list and product page, add a feature, the feature page with the journey steps above today's case tabs (FR8 to FR10) | S2, S3, S4 | Forms that create and then navigate: lifting the new id to the router |
| **U6 implementation status** | model + ui | The ordered steps; moving next and previous as new rows; the current step and its date; on the feature and product pages (FR11) | S5 | An `as const` array as the single list of steps, and `(typeof STEPS)[number]` as their type |
| **U7 product metrics** | model + ui | Pure functions for revenue per user, retention, margin, LTV and CAC with hand-worked tests; the cards on the product page with formula and inputs; "missing" when an input is absent (FR13, FR14) | S6 | A finite geometric series: LTV checked against its closed form in a test |

## Dependencies

```
U1 storage  ->  U2 signed requests  ->  U3 portfolio API  ->  U4 sign-in and shell  ->  U5 pages
                                                                                         |
                                                                                         +->  U6 status
                                                                                         +->  U7 metrics
```

U1 to U3 change no screen: all existing tests must still pass after each
(with requests now signed). U4 is the line that matters: once it works, the
app is usable again in its new shape. U6 is a must (R16); U7 is a should and
the first to cut.
