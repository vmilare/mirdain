# Ideation (discovery)

Moved here from `discovery/` on 2026-11-03. The decision log is now in
`definitions/02-workplan/` and the research is in `definitions/04-research/`.

This folder is where we work out **who the customer is, what they need and
what we build for them**, before writing product code. It puts working
agreement #1 from `CLAUDE.md` into practice: market and customer come first.

It follows the **Product-Market Fit Pyramid** from *The Lean Product
Playbook* (Dan Olsen). We work from the bottom up: each layer rests on the
one below it.

```
  5. UX                    ┐
  4. Feature set           │ Solution space: what we build
  3. Value proposition     ┘
  2. Underserved needs     ┐ Problem space: what the customer needs
  1. Target customer       ┘
```

## Lean Product Process: where each step lives

| Step | File |
|---|---|
| 1. Determine target customers | `1-target-customer.md` |
| 2. Identify underserved needs | `2-underserved-needs.md` |
| 3. Define the value proposition | `3-value-proposition.md` |
| 4. Specify the MVP feature set | `4-feature-set.md` |
| 5. Create the MVP prototype | `5-ux.md` |
| 6. Test the MVP with customers | `definitions/04-research/` |

## Rules for this folder

1. **Everything is a hypothesis until evidence supports it.** Each hypothesis
   has a status: `untested`, `supported` or `rejected`, plus the evidence that
   set that status.
2. **Some evidence counts more than other evidence.** From strongest to weakest:
   - What someone actually *did* the last time this came up (behavior).
   - What someone *says* they would do or want (opinion).
   - What we *think* (our guess).
   A single behavior counts for more than ten opinions.
3. **Decisions are logged.** When we settle something, it goes into
   `definitions/02-workplan/decision-log.md` with the date and the reason, and then into `CLAUDE.md`.
4. **Demo data and interview notes never include real company financials.**
   Anonymize people and companies in interview notes.
5. **Keep the two levels apart.** The pyramid is about **our** customer (the
   PM). The fictional fintech and its customers live only in
   `demo-scenario.md`.

## Other files

| File | What it holds |
|---|---|
| `demo-scenario.md` | The fictional company, its initiative and the story the demo tells. |
| `customer.md` | **Probably an older draft of `1-target-customer.md`** (four roles instead of five, nothing links to it). Kept so nothing is lost. Delete it once you've confirmed. |
| `definitions/02-workplan/decision-log.md` | Dated log of discovery decisions and their reasons. |
| `definitions/04-research/desk-research/demo-company-references.md` | Real fintechs used only as business-model references. |
| `definitions/04-research/desk-research/pix-ai-chatbot-research.md` | Desk research behind the demo initiative (Pix through an AI chatbot). |
| `definitions/04-research/desk-research/archived-demo-emergency-savings.md` | The previous demo initiative, archived on 2026-10-29. |
| `definitions/04-research/desk-research/employer-savings-research.md` | Desk research behind the archived emergency-savings initiative. |
| `definitions/04-research/desk-research/sketches/` | Founder sketches (e.g., inputs and outputs, 2026-10-29). |
| `definitions/04-research/customer-research/interview-guide.md` | How to run customer conversations, and which questions to ask. |
| `definitions/04-research/customer-research/interview-template.md` | Copy this file for each conversation's notes. |
| `definitions/04-research/customer-research/interviews/` | One file per conversation (`YYYY-MM-DD-role.md`). |

## Current focus

- [x] Define the demo's goal: validate a business (2026-10-19).
- [ ] Build the first prototype (`5-ux.md`) and test it with real PMs.
      Build first; interviews start once it works (decided 2026-10-29).
- [ ] Write down one real story of an initiative being defended to a CFO.
- [ ] Rate the needs in `2-underserved-needs.md` with real PMs, Heads of
      Product and CFOs.
- [x] Decide on F7: a light evidence layer behind each assumption (2026-10-19).
