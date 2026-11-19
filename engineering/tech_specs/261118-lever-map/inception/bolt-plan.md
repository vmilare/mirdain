# Bolt plan

AI-DLC stage 2.9: Delivery Planning. Tracker steps: "Spec for PRD 04"
(`w3-thu-inc`) when this is approved; "Domain lever library... ranking"
(`w3-thu-levers`) after B2; "The lever map screen" (`w3-fri-map`) after
B3; "PRD 04 done" (`w3-sat-bt`) after the founder's click-through.

| Bolt | Units | Definition of Done | Main risk |
|---|---|---|---|
| B1 | U1 product tree, U2 figures and levers | The product tree's tests pass by hand and against a loop; every lever has a value, range and origin; `npm test` and typecheck pass | The tree's month-36 contribution must be believable for Tarumã (about R$ 2–3 billion of revenue over 3 years): checked by hand before moving on |
| B2 | U3 ranking, U4 ranges and links | Tarumã's levers rank, with swings in R$; Claude proposes a range and a link through MCP; accepting them changes the map. Tick `w3-thu-levers` | Ranges from history can be narrow, making real levers look small. The "too flat" rule and benchmarks fix it; checked on the ranking |
| B3 | U5 screen, U6 demo data | The map in the app, both languages and themes, phone width; Finance reads; fallback loads. Tick `w3-fri-map` | Recharts' look against the approved design tokens. Keep the chart plain: one bar per lever |

**If behind:** cut R6 (already out), then market levers (R5: their labels
stay, the analyst's benchmark proposals go), then keep the top five levers.
