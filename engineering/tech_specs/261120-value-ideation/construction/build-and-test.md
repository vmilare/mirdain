# Build and test: PRD 05, value ideation

## How to run it

From `engineering/`:

```bash
npm test                     # 428 tests
npm run typecheck            # clean
npm run demo -- --fallback   # Tarumã, with the analyst's cards waiting
npm run api:demo && npm run web
```

Sign in as Ana, open Features → Pix through the chatbot, finish the brief
and the lever map; the journey opens Ideation. Company › Goals, as Rafael,
holds the valuation settings (the demo sets 20% a year and 4×).

## Results (2026-11-20)

| Bolt | Units | New tests | Checked in the app |
|---|---|---|---|
| B1 | U1 one source, U2 attached to levers | 8 | Pix's base case still pays back in month 16 on the lever map's values |
| B2 | U3 cards, U5 scenarios and value | 17 | API: cards, effect 16 → 22 for the retention-gain benchmark |
| B3 | U4 the model in the browser, U6 the screen | 5 | Screenshots at 1280 px as Ana and 390 px as Carla |
| B4 | U7 Claude and demo data | 2 | MCP: `get_journey` at the brief and at ideation |

## PRD 05's "done when", to check together

1. Ideation shows the business numbers read-only ("from the lever map"),
   and the feature's assumptions grouped under retention, cost to serve and
   the investment.
2. Drag the retention gain: the result strip (net impact, payback against
   the bar, break-even) and the P&L by year move at once. Reload: the saved
   values are back.
3. Drag, then "Keep this value" with a reason: the assumption shows the new
   value, and the Ideation step's decisions list it.
4. The analyst panel: three analogues (Nubank, Itaú, Banco do Brasil, with
   links), two challenges, a risk, and the retention-gain benchmark showing
   "payback moves from month 16 to month 22". Adapt it (change the base),
   adopt the analogues, dismiss one challenge.
5. Three scenarios side by side with payback, net impact, DCF and EV/Sales.
6. "Continue to Pitch" stays disabled while a card waits.
7. As Carla: everything reads; no sliders move, no buttons.
8. In Claude Desktop (re-add the skill v2 and restart): ask "what's next
   for Pix?". Claude calls `get_journey` first and proposes only for the
   current step. At Ideation, a proposal for a business number is refused
   with a pointer to the lever map.
