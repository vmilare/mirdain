# Code summary: U4 the analyst's ranges and links

- **Two new proposal kinds:**
  - `lever-range`: lever, low, high, source, date, why. Refused if upside down.
  - `lever-link`: lever, why.
  - Both are refused on a case with no feature.
- **Accepting:**
  - a range is appended to the product's `lever_ranges` (source "study (date)", signed);
  - a link is appended to the feature's `lever_links`.
  - The exhaustive `switch` with `never` forced both to be handled.
- **MCP tools (`lever-tools.ts`):** `get_lever_map`, `propose_lever_range` and `propose_lever_link`. Lever ids are checked against the library; a feature assumption like adoption is refused.
- **Inbox card:** shows both kinds. Lever names are in both languages; `lever-format.ts` formats each unit.

| Requirement | Tests |
|---|---|
| FR7 ranges, FR8 links | `lever-map-service.test.ts`, `lever-tools.test.ts` (3) |
| FR9 Claude reads the map | `lever-tools.test.ts` |
