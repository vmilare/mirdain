# Build and test: PRD 04, the lever map

## How to run it

From `engineering/`:

```bash
npm test                     # 382 tests
npm run typecheck            # clean
npm run demo -- --fallback   # Tarumã, with the analyst's lever proposals waiting
npm run api:demo && npm run web
```

Open a feature and finish its brief; the journey then opens the Lever map. Accept the analyst's ranges and links to see the order settle.

## Results (2026-11-18)

| Bolt | Units | New tests | Checked in the app |
|---|---|---|---|
| B1 | U1 product tree, U2 figures and levers | 16 | Month 1 by hand; R$ 2.33 billion over 36 months |
| B2 | U3 ranking, U4 ranges and links | 10 | API: ranking before and after benchmarks |
| B3 | U5 screen, U6 demo data | 1 | Headless Chrome at 1280 and 390 px, as Ana and as Carla |

## PRD 04's "done when", to check together

1. As Ana, open the Pix feature's Lever map: ten levers ranked by the change in the 36-month contribution, each with a label (company, domain, market).
2. Open a lever: today's value, unit, range and where it comes from, source, owner, confidence.
3. Unsourced ranges are marked. Accept the analyst's benchmarks: retention rises to the top, the tax rate falls to the bottom.
4. Accept the Pix links: retention and cost to serve are highlighted with the reason.
5. As Carla: everything reads, no buttons.
6. In Claude Desktop (quit and reopen it first): `get_lever_map`, then propose a range or a link.
