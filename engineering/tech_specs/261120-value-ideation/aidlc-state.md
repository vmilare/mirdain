# Intent: value ideation

- **PRD:** `definitions/05-prds/05-value-ideation.md` (approved 2026-11-20)
- **Started:** 2026-11-20
- **Current stage:** Construction, B2

## Stages and approval gates

Tick a stage only after the user has approved its artifacts.

### Inception
- [x] Requirements: `inception/requirements.md`
- [x] User stories: `inception/stories.md`
- [x] Units of work: `inception/unit-of-work.md`
- [x] Bolt plan: `inception/bolt-plan.md`

### Construction (repeat per unit)
| Unit | Functional design | Code-generation plan | Unit tests | Code summary |
|---|---|---|---|---|
| U1 one source | [x] | [x] | [x] | [x] |
| U2 attached to levers | [x] | [x] | [x] | [x] |
| U3 cards | [ ] | [ ] | [ ] | [ ] |
| U4 the model in the browser | [ ] | [ ] | [ ] | [ ] |
| U5 scenarios and value | [ ] | [ ] | [ ] | [ ] |
| U6 the ideation screen | [ ] | [ ] | [ ] | [ ] |
| U7 Claude and demo data | [ ] | [ ] | [ ] | [ ] |

- [ ] Build and test: `construction/build-and-test.md`

## Log

- 2026-11-20: PRD 05 reviewed and approved by the founder: one source for
  every number, four card kinds (analogue, benchmark range, challenge,
  risk), adoption by kind, the gate (every card decided), built directly
  without a mock. Tracker: "Review PRD 05" ticked. Inception drafted in one
  sitting, with two questions: the baseline across scenarios (Q1) and the
  inputs of value (Q2).
- 2026-11-20: inception approved by the founder, with both recommendations: Q1, the baseline holds the lever's value in all three scenarios; Q2, the discount rate and the EV/Sales multiple are company settings beside the bar, entered by the Head of Product with a source. Tracker: "Spec for PRD 05" ticked. B1 starts.
- 2026-11-20: B1 done: U1 and U2, 8 new tests, 404 in all. Pix's base case still pays back in month 16 on the lever map's values (retention 98.49999…% vs 98.5%: no visible change). Tests that ran a feature's case on a product with no figures now use `attachToProductWithFigures`. Excel import skips the business rows of a feature's case. Open: a pending proposal for a business number made before the rule (the founder's #21, interchange) can't be accepted; U3 shows it as "no longer applies", with Dismiss only.
