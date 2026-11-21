# Bolt plan

AI-DLC stage 2.9: Delivery Planning. Tracker steps: "Spec for PRD 05"
(`w4-mon-inc`) when this is approved; "New kinds of card…" (`w4-mon-cards`)
after B2; "Live what-if…" (`w4-tue-whatif`) after B3; "The Claude skill
rewritten…" (`w4-wed-skill`) after B4; "PRD 05 musts done" (`w4-wed-bt`)
after the founder's click-through.

| Bolt | Units | Definition of Done | Main risk |
|---|---|---|---|
| B1 | U1 one source, U2 attached to levers | Pix's case reads the lever map's values; base payback stays month 16; baseline changes and proposals refused; `npm test` and typecheck pass | The case's results move when its baseline comes from computed figures (retention 98.49999…% vs 98.5%). Checked against the golden master before moving on |
| B2 | U3 cards, U5 scenarios and value | The four card kinds from Tarumã's data; adopt, adapt, dismiss; effect before deciding; three scenarios with value. Tick `w4-mon-cards` | Valuation inputs (Q2) not settled: build with payback and net impact first, add value when answered |
| B3 | U4 the model in the browser, U6 the screen | Ideation in the app: sliders move the strip at once; keep with a reason; the panel; the gate; Finance reads; both languages and themes; phone width. Tick `w4-tue-whatif` | The model's speed in the browser: a 36-month run on every slider move. Measured first; if slow, recompute on release instead of on every move |
| B4 | U7 Claude and demo data | `get_journey`; skill v2; fallback cards; a full run with a real Claude. Tick `w4-wed-skill` | Claude picking the wrong tool again: the skill and tool descriptions name the step |

**If behind:** cut R11 (already out unless time allows), then the effect
before deciding (FR6), then adapting (adopt or dismiss only). The three
scenarios (FR9) are never cut.
