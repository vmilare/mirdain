# Intent: value sizing, goals with evidence

- **PRD:** `definitions/05-prds/05-value-ideation.md`, section R (approved 2026-12-02)
- **Started:** 2026-12-02
- **Current stage:** Construction done (B1–B4, 2026-12-02); waiting for the founder's click-through and a run with a real Claude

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
| U2 sizing storage and service | [x] | [x] | [x] | [x] |
| U3 the analyst's cards | [x] | [x] | [x] | [x] |
| U4 what-if on the feature tree | [x] | [x] | [x] | [x] |
| U5 the value sizing screen | [x] | [x] | [x] | [x] |
| U6 Claude and demo data | [x] | [x] | [x] | [x] |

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
- 2026-12-02: the founder asked to finish every layer and commit; the
  product average stays for the demo (Claude's recommendation, recorded in
  PRD 05, R.5). B2–B4 in one sitting:
  - U2: `domain/sizing.ts`, `storage/sizing.ts` (three append-only tables,
    no schema version bump: CREATE TABLE IF NOT EXISTS adds them),
    `service/sizing-service.ts`, routes under `/api/features/:id/sizing`;
    the value sizing gate (journey) now reads the sizing gaps.
  - U3: five suggestion kinds (driver-evidence, sizing-frame, sizing-goal,
    sizing-cost, sizing-rollout) and their cards; `mcp/sizing-tools.ts`
    (get_sizing, run_sizing, propose_driver_evidence, propose_frame,
    propose_goal, propose_cost, propose_rollout); `get_journey` lists them.
    Deviations: a frame or goal may be proposed for a driver not yet
    confirmed (accepting still needs it), so the demo can pre-load them;
    evidence strength gains "observational" (users vs non-users), the
    demo's own evidence and the classic trap.
  - U4: `web/src/sizing-what-if.ts`; a test checks the browser equals the
    server.
  - U5: `ValueSizingScreen.tsx`, `SizingDriver.tsx`, `SizingFields.tsx`;
    the old `IdeationScreen.tsx` and `FeatureBet.tsx` removed. Checked by
    screenshot at 1440 and 390 px on a copy of the founder's data: Pix for
    seniors sized by hand (rollout, reach × effect, a squad), +R$ 1.9M net
    profit over 36 months, payback month 26, step finished. FR27 (edit the
    band here) not built: the `should` cut first.
  - U6: skill's value sizing section rewritten; the demo's old benchmark
    card replaced by the chatbot case's evidence (2), frame, goal (citing
    the evidence), rollout and four costs. No fallback cards for Pix for
    seniors: it isn't in the demo loader (the founder created it).
  502 tests. Open: the demo script (`docs/demo-script.md`) still tells the
  old ideation beat; the old case (assumptions, `runRetentionCase`, Excel,
  freeze) retires after the demo.
- 2026-12-02: the founder asked for an AI first draft the PM tweaks with
  the model (PRD 05, R24; decision log). A `sizing-draft` proposal and
  `propose_sizing_draft`; `keepDraft` fills only the gaps, with the PM's
  typed values as overrides (`POST /api/suggestions/:id/keep-draft`);
  `web/src/sizing-draft.ts` lays the draft over the view by the same rule
  and recomputes each goal's landing live; draft mode in the panels; the
  demo's separate sizing cards became one draft. Fixed: the break-even
  showed 0% with no costs ("needs-costs" now). A screenshot found the
  keep request expecting URL-style targets; a test now covers it. Checked
  on a copy: draft in place, a value changed, kept, step finished. 510
  tests.
- 2026-12-02: the founder's flow for value sizing (decision log): the app
  starts the PM's own Claude Code in the background when a feature enters
  the step (`src/agent/analyst-runner.ts`, routes
  `/api/features/:id/analyst`), and the PM sets each driver's target from
  the analyst's suggestion (R25, R26). First real run on a copy of the
  founder's data (Pix for seniors): 2 min 36 s, 6 evidence cards with
  sources, a draft with the analyst's own frame (60+ users × keep simple
  mode on × gain), a suggested target, 8 cost lines, 7 CFO questions and
  risks; nothing kept without the PM. The analyst wrote four one-off
  costs for a squad that works months 1 to 4: a monthly cost with an end
  month would fit better (open). The first web check crashed the page:
  the API was still the old process (no target fields); restarted. 517
  tests.
- 2026-12-02: the founder's review of the analyst's first run: the costs
  were deep and incoherent (a squad split into monthly one-offs), the text
  long, the sources unchecked. Changes: a monthly cost can end early
  (`endMonth`; the composer's `$started`/`$running` switches), a team is
  one line (people × time on the feature × hours × cost per hour), customer
  support as its own line; at most 4 evidence cards, 4 costs and 4
  questions or risks, length limits on every text, a 3-point answer; every
  evidence card quotes its source (`quote`), opened before sending;
  drafted costs can be left out ("Include this cost", `skippedCosts`).
  Same test on a reset copy: 1 min 43 s, 4 quoted evidence cards, 4
  structured costs, 3 questions and risks, a 50-word answer; unticking a
  cost moved the result live. 519 tests.
