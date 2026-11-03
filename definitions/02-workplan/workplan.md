# Workplan

- **Today:** 2026-11-03
- **Deadline:** live demo by 2026-12-10, about 5 weeks away (moved from 2026-12-31 on 2026-11-03).
- **Build plan and block status:** `engineering/tech_specs/plan.md`,
  section 5. This file covers the project as a whole: build, customers,
  business.

## Where we are

| Track | Status |
|---|---|
| **Build** | Blocks B0-B7 done (2026-10-29): model, ledger, storage, API, web app, MCP server, skill and demo data. F9 (CFO one-pager) was not built. |
| **Demo** | B8 (rehearsal) is open: two full runs of the demo script with a real Claude client connected through MCP. |
| **Customers** | No interviews yet. Per the 2026-10-29 decision, they start once a first prototype exists, which is **now** (B4 was "first working prototype: interviews can start"). |
| **Business** | Pricing, the payer and go-to-market haven't been explored yet. They're needed for the goal "validate a business". |

## Next steps

Draft, for the founder to adjust:

| # | Step | Done when |
|---|---|---|
| 1 | **B8: rehearse the demo** | Two full runs of `engineering/codebase/docs/demo-script.md` without fixes |
| 2 | **Start customer interviews** | 3-5 PMs and 1-2 CFOs booked, using `definitions/04-research/customer-research/interview-guide.md` (target from `definitions/03-ideation/5-ux.md`) |
| 3 | **Update the pyramid with evidence** | Ratings in `definitions/03-ideation/2-underserved-needs.md` replaced with interview data, and each hypothesis marked supported or rejected |
| 4 | **Decide what to change for the demo** | Changes written as PRDs in `definitions/05-prds/` and specs in `engineering/tech_specs/` |
| 5 | **Explore the business** | The payer, a first pricing hypothesis and a first go-to-market hypothesis written down |
| 6 | **Final demo** | By 2026-12-10 |

## Scope guardrails

- Cut order if late (updated 2026-11-03 in
  `definitions/03-ideation/4-feature-set.md`): deck (F25), lever flags
  (F24), Excel import (F16), risk register (F20), case page (F25),
  portfolio (F8). The lever map (F23) needs the risk map's ranking (F15),
  so F15 is no longer cut.
- New features need a need from the pyramid and, from now on, a PRD.
