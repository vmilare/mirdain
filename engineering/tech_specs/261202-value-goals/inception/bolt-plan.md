# Bolt plan

AI-DLC stage 2.9: Delivery Planning.

| Bolt | Units | Target | Definition of Done | Main risk |
|---|---|---|---|---|
| B1 | U1 | 2026-12-03 | Model tests pass; the demo case measured old vs new and shown to the founder | The composed tree's numbers move far from the old case's (new users, tax on profit): the founder decides with the measurement in hand |
| B2 | U2, U3 | 2026-12-04 | Pix for seniors sized through the API and MCP alone; the gate works | Four new card kinds in one day |
| B3 | U4, U5 | 2026-12-05 | Pix for seniors sized on screen by hand, at 1280 and 390 px | The screen is the biggest piece; the cut is FR27 (range editor here) and the defence panel's layout |
| B4 | U6 | 2026-12-06 | The chatbot case rebuilt; a run with a real Claude on Pix for seniors; the founder's click-through | Finding real studies for the fallback cards |

That leaves 2026-12-07 to 12-09 for the pitch (PRD 06: case page, Excel
sheet, stamp) and the rehearsals, so the pitch must start as soon as B4
ends. If B3 slips, cut first FR27, then the frame proposal's screen
(Claude's frames still work through MCP and show as a card).

## Sequencing rationale

The model first: everything else shows its numbers, and the measurement
(FR9) is the one result the founder should see before the screen is built.
Then storage and cards together, because the gate and the cards share the
same records. The browser what-if before the screen, so the screen is built
on the final data. Claude and the demo data last, once the shapes are
fixed.
