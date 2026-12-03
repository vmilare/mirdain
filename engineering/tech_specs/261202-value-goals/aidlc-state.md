# Intent: value sizing, goals with evidence

- **PRD:** `definitions/05-prds/05-value-ideation.md`, section R (approved 2026-12-02)
- **Started:** 2026-12-02
- **Current stage:** Construction, B1 done; waiting for the founder on FR9 (average vs groups) before B2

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
| U1 the feature tree | [x] | [x] | [x] | [x] |
| U2 sizing storage and service | [ ] | [ ] | [ ] | [ ] |
| U3 the analyst's cards | [ ] | [ ] | [ ] | [ ] |
| U4 what-if on the feature tree | [ ] | [ ] | [ ] | [ ] |
| U5 the value sizing screen | [ ] | [ ] | [ ] | [ ] |
| U6 Claude and demo data | [ ] | [ ] | [ ] | [ ] |

- [ ] Build and test: `construction/build-and-test.md`

## Log

- 2026-12-02: PRD 05 section R approved by the founder (goals with
  evidence; net profit; the demo case onto goals and costs; company setup
  and the runway lower in the cut order). Tracker: "Decide how value
  sizing works" and "Review PRD 05's revision" ticked. Inception drafted
  in one sitting after reading the engine: `findInputBreakEven` and
  `withValuation` already work on any tree, so the feature's case is a
  tree composed as data, not new model code per feature. Four questions
  for the founder (Q1–Q4).
- 2026-12-02: inception approved by the founder with Q2–Q4 as recommended.
  Q1 changed: the PM defines the rollout (launch, months to full adoption
  per feature, months for the behaviour to settle per driver), no
  defaults. Tracker: "Spec for goals with evidence" ticked. B1 starts.
- 2026-12-02: B1 done: U1, 23 new tests, 484 in all. The `ramp` operation
  and `renameReads` joined the engine; the feature's case is composed from
  the product's tree. FR9 measured (code summary): base payback 16 → 20
  (step) or 23 (6 months to adopt, 3 to settle); lower because of the tax
  on profit, cost to serve, the product average and costs on new users.
  Tracker: "The model…" ticked.
