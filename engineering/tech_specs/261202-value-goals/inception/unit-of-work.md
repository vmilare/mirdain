# Units of work

AI-DLC stage 2.7: Units Generation (the three AI-DLC files merged).

## Units

| Unit | Kind | What it does | New concept for the log | Stories |
|---|---|---|---|---|
| U1 the feature tree | model | Frames and their unit check; the `ramp` operation; `composeFeatureTree` (without / with, goals, costs, net impact); scenarios, payback, value, break-even per driver, band check; the measurement on the demo case (FR1–FR9) | Building data from data: a function that writes a tree, with ids made from templates (`with.${id}`) | S1, S3, S4, S5, S6 |
| U2 sizing storage and service | library | Tables for frames, goal values, cost lines and settings, append-only; `getSizing`, `runSizing`, the gate; API routes (FR10–FR16) | A discriminated union stored as JSON and checked by zod on the way back | S3, S5, S6, S7 |
| U3 the analyst's cards | library | Four suggestion kinds and how each is accepted; MCP tools; `get_journey` (FR17–FR21) | — (reuses the inbox's pattern) | S2, S3, S4, S6 |
| U4 what-if on the feature tree | ui | The browser composes and runs the same tree; dragging a factor reruns it (FR25) | — | S3 |
| U5 the value sizing screen | ui | Driver panels (stake, evidence, goal, defence), costs panel, band strip, range editor; en and pt-BR (FR23, FR24, FR26, FR27) | Lifting state up: one parent owns the explored values for every panel | S1–S7 |
| U6 Claude and demo data | library | Skill section; the chatbot case rebuilt on goals and costs; Pix for seniors' fallback cards with real sources; docs (FR22) | — | S2 |

## Dependencies

```
U1  ->  U2  ->  U3
U1  ->  U4  ->  U5
U2  ->  U5
U3, U5  ->  U6
```
