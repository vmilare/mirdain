# Code summary: U3 the ranking and its API

- **`getLeverMap(featureId)`:**
  - the feature's product's levers fill the product tree at today's values (`todaysInputs`, with the starting customers);
  - `rankInputsBySwing` moves each lever across its range;
  - the result is the 36-month contribution (R$ 2.19 billion for Tarumã) and the levers ranked by the size of their change, with the change and both ends;
  - each lever carries the feature's accepted link, if any;
  - with missing levers, the map can't run: `result` is null, `missing` lists them.
- **API:** `GET /api/features/:id/levers`.

## Finding during the build

- **Unsourced ranges can dominate the order.** The first ranking put interchange (regulated) and the tax rate (set by law) near the top, only because their flat histories fall back to ±10%.
- **The ranking is honest about those ranges; the ranges are the weak link.** So the screen flags unsourced ranges, and the demo's fallback pre-loads labelled benchmarks (U6).
- **With a benchmark for retention (97.5%–99.0%), retention ranks first:** tested.

| Requirement | Tests |
|---|---|
| FR6 ranking | `lever-map-service.test.ts` (6) |
