# Units of work

AI-DLC stage 2.7: Units Generation. One new concept per unit, not repeated
from earlier logs.

| Unit | Kind | What it does | Stories | New concept |
|---|---|---|---|---|
| **U1 the product tree** | model | The `stock` operation (evaluate, check, tests); the standard product tree for a payment account; hand-worked tests to month 36 (FR1, FR2) | S1 | A recurrence: a stock fed by a flow, checked against its closed form |
| **U2 product figures and levers** | library | Four new monthly figures (storage, demo data); the lever library (label, unit, tree input); today's value, source, owner, confidence; ranges by origin (FR3 to FR5, FR10) | S2 | `Record<K, V>` built from a union with `satisfies`, as a lookup table of lever definitions |
| **U3 the ranking and its API** | library | `getLeverMap`: values, ranges, swings ranked by `rankInputsBySwing`; `GET /api/features/:id/levers` (FR6) | S1 | Sorting with a comparator on `Decimal` (`comparedTo`) |
| **U4 the analyst's ranges and links** | library | Suggestion kinds `lever-range` and `lever-link`; accepting them; `lever_ranges` and `lever_links`; MCP tools `get_lever_map`, `propose_lever_range`, `propose_lever_link` (FR7 to FR9) | S3, S4 | Discriminated unions growing: the `never` check catches every switch to update |
| **U5 the map screen** | ui | The Lever map tab; a ranked bar chart in Recharts; the lever detail; proposals inline; highlights; Finance reads (FR11, FR13) | S1 to S4 | Recharts (library): a chart built from React components |
| **U6 demo data and fallback** | library | The four figures for 12 months; fallback proposals (FR12) | S5 | — |

## Dependencies

```
U1 product tree  ->  U3 ranking  ->  U5 screen
U2 figures, levers ->  U3
U4 ranges and links  ->  U5  ->  U6
```
