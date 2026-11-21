# Units of work

AI-DLC stage 2.7: Units Generation. One new concept per unit, not repeated
from earlier logs.

| Unit | Kind | What it does | Stories | New concept |
|---|---|---|---|---|
| **U1 one source** | library | The case of a feature reads 8 baseline numbers from its product's levers; changes, imports and proposals for them are refused; the case view marks them (FR1, FR2) | S1 | `Extract`: splitting a union in two (baseline keys and the feature's keys) |
| **U2 attached to levers** | library | The table from each feature assumption to its lever, or the investment; in the case view and `get_case` (FR3) | S1 | A total table checked by the type: `Record` over a union that `Extract` built |
| **U3 cards** | library | Card kinds from stored suggestions; source and date required; adopt, adapt, dismiss; the effect before deciding; MCP changes (FR4 to FR6, FR14 tools) | S3, S6 | A changed copy, not a change (immutability) |
| **U4 the model in the browser** | model, ui | The pure model imported by the web app; live what-if on sliders; "Keep this value" with a reason (FR7, FR8). ADR: the model also runs in the browser | S2 | `useMemo`: recompute only when the inputs change |
| **U5 scenarios and value** | model, library | Payback, net impact, DCF and EV/Sales per scenario, with `withValuation`; the inputs of value as Q2 decides (FR9) | S4 | Present value: discounting a cash flow (finance) |
| **U6 the ideation screen** | ui | Result strip, assumptions by lever, scenarios, P&L, analyst panel; the gate and the record (FR10 to FR13, FR16) | S2 to S5 | `position: sticky`: the strip that stays in view |
| **U7 Claude and demo data** | library | `get_journey`; the skill v2; fallback cards (FR14, FR15) | S3, S6 | — |

## Dependencies

```
U1 one source -> U2 attached -> U4 browser model -> U6 screen
U3 cards ----------------------------------------> U6
U5 scenarios and value --------------------------> U6 -> U7
```
