# Intent: product brief

- **PRD:** `definitions/05-prds/03-product-brief.md` (approved 2026-11-12)
- **Started:** 2026-11-18
- **Current stage:** Done (2026-11-18). PRD 03 built and checked by the founder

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
| U1 brief storage | [x] | [x] | [x] | [x] |
| U2 the bar | [x] | [x] | [x] | [x] |
| U3 attachments | [x] | [x] | [x] | [x] |
| U4 Claude reads the brief | [x] | [x] | [x] | [x] |
| U5 the brief screen | [x] | [x] | [x] | [x] |
| U6 the change and research | [x] | [x] | [x] | [x] |
| U7 what's still missing | [x] | [x] | [x] | [x] |
| U8 demo data and fallback | [x] | [x] | [x] | [x] |

- [x] Build and test: `construction/build-and-test.md`

## Log

- 2026-11-18: intent started after PRD 01 was closed (its "done when"
  checked by the founder in the running app). Requirements drafted, with
  three product questions: who approves an exception to the bar, which
  research files, and whether the status moves by itself. Stories, units
  and the bolt plan follow the answers, since the answers shape the units.
- 2026-11-18: the founder answered: Finance sets the bar and approves
  exceptions, with the roles simplified to PM and Finance across the app
  (built, tested and committed first: 1135503); images, PDF and text; the
  status stays manual. Stories, eight units and four bolts drafted.
- 2026-11-18: inception approved by the founder. Tracker step "Spec for
  PRD 03" ticked. B1 starts.
- 2026-11-18: B1 done: U1 (8 new tests) and U2 (16 new tests), 319 in all;
  typecheck clean. Design notes folded into each code summary. A feature's
  case is now judged against its bar in force.
- 2026-11-18: B2 built: U3 (15 new tests) and U4 (8 new tests), 342 in all;
  typecheck clean. The founder connected Claude Desktop to the MCP server;
  the PDF test (LANTERN-47) is run, and its result is pending confirmation.
- 2026-11-18: PDF test passed: Claude Desktop read the PDF handed over by
  get_attachment as an embedded resource. B2 done. B3 starts.
- 2026-11-18: B3 built: the feature page opens on the brief (known data,
  core answers with history, the bar with estimate, exception and Finance's
  answer, screens, research, findings); Company > Goals sets the bar.
  Checked in headless Chrome at 1280 and 390px as Ana and Carla; Carla's
  Approve click made the 18-month exception the bar in force. The demo
  database now holds test data (bar, exception, test PDF); U8's
  `npm run demo` rebuilds it. Still to do for B3: learning log (details
  and summary; useRef) and the U5/U6 code summaries.
- 2026-11-18: B3 done: learning log (details/summary, useRef) and U5/U6 code summaries written. B4 starts.
- 2026-11-18: B4 done: U7 (9 new tests) and U8 (4 new tests), 355 in all.
  The fallback story checked in the running app. Tracker: "The brief"
  ticked; "PRD 03 done" waits for the founder's click-through.
- 2026-11-18: founder's revision: the product team acts, Finance reads.
  Roles PM, Head of Product, Finance (read-only, enforced by the API's
  signed-in middleware and hidden controls via a React context). No
  exceptions or approvals: a missed bar asks for the PM's justification.
  Schema version 4. 350 tests.
- 2026-11-18: founder's revision of R7: gaps name their assumption and no
  longer say who to ask; "Mark as done" became "Apply to the case" (a
  revision, its evidence and the closing, in one transaction) or "Close with
  a note". Closings record the analysis (finding, source, before → after)
  for the pitch (PRD 06, R10). Schema version 5. 355 tests.
- 2026-11-18: the founder ran PRD 03's click-through and closed it. Demo
  data made consistent with the case (digital account at 4.0M actives,
  98.5% retention, R$ 22.40 revenue per user). Tracker: "PRD 03 done" ticked.
