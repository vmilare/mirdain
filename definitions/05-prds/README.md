# PRDs (Product Requirements Documents)

One PRD per feature or coherent slice of the feature set. A PRD says **what**
and **why**, never **how**. The "how" belongs in
`engineering/tech_specs/<intent>/`.

- File name: `NN-short-name.md`, for example `01-brief.md`.
- Start from `_template.md`.
- A PRD is ready for a tech spec only when its status is `approved`.
- Each PRD links to the feature in `../03-ideation/4-feature-set.md` and the
  need it serves in `../03-ideation/2-underserved-needs.md`.

## When to write one

- **Yes:** each stage in section 2 of `../02-workplan/demo-plan.md`, and any
  new feature that gets a "yes" in the feature set.
- **No:** bug fixes, visual polish inside an approved mock, and model changes
  the customer can't see. Those go straight to a tech spec or a plan step.

## The method: Working Backwards

PRDs follow Amazon's **Working Backwards** method (the PR/FAQ). You start
from the finished experience and the customer's benefit, and only then
decide what to build. If the press release isn't exciting or the FAQ has
no good answers, the feature changes before any code does.

The template has two parts, filled in order:

| Part | Section | Question it answers |
|---|---|---|
| **A. Working backwards** | 1. Five customer questions | Do we know who this is for and why? |
| | 2. Press release | Would a PM care if this shipped tomorrow? |
| | 3. FAQ (customer and internal) | What would they ask, and what do we still not know? |
| | 4. What success looks like | How will we know it worked, or that it didn't? |
| **B. Definition** | 5. User stories | What does the person get done? |
| | 6. Requirements | What exactly must be true in the app? |
| | 7. Where content comes from | Does every number come from the model? |
| | 8. Out of scope and cut order | What are we not doing, and what goes first if late? |
| | 9. In the demo | What does the audience see, and what if a live part fails? |
| | 10. Open questions | What's still unknown? |

Part A can be shown to a customer in an interview. Part B is for us and the
tech spec.

## Rules for writing a good one

1. **Customer first, in their words.** The problem is the customer's moment
   and need, never our solution ("PMs need a lever map" is a solution).
2. **Honest about evidence.** Say whether what we know is a guess, an
   opinion or a behavior (`../03-ideation/README.md`, rule 2). Quotes in the
   press release are imagined and marked as such; they are never evidence.
3. **What, not how.** For each sentence ask: could a PM or a CFO check this
   by using the app? If only a developer could (tables, endpoints,
   algorithms, libraries), it goes in the tech spec. Model rules are written
   as the business rule ("break-even is the lever value where payback equals
   the bar"), not as the method.
4. **Every piece of content has an origin.** Entered by the PM, computed by
   the model, found with a source and date, or suggested by AI and waiting
   for the PM. A number that is neither entered nor computed breaks tenet 1;
   a suggestion that changes the case without the PM's yes breaks tenet 3.
5. **Requirements a person can check.** Numbered (R1, R2…), each with a
   "done when". Priorities match section 3 of `demo-plan.md`. More than
   about eight musts means the PRD should be split.
6. **Success is observable.** A behavior with a target beats an opinion.
   Write down what failure looks like too.
7. **Short.** Press release under one page, whole PRD around two or three.
   Link to the vision, the demo plan and the feature set instead of
   repeating them. Point to the mock instead of describing the layout.

## Lifecycle

| Status | Means | Next step |
|---|---|---|
| `draft` | Being written | A screen in the clickable mock |
| `review` | Draft and mock are ready; Claude runs the checklist and pushes back | The founder approves or sends back |
| `approved` | Ready for a tech spec | Start an intent in `engineering/tech_specs/` |
| `shipped` | Built and seen working in the app | Update the feature set and the index |
| `cut` | Dropped. Keep the file and write why at the top | Log it in `../02-workplan/decision-log.md` |

After approval, changes go in the PRD's change log with a date. A change in
scope is also a product decision, so it goes in the decision log.

## Review checklist

Claude runs this before a PRD moves from `review` to `approved`:

- [ ] All five customer questions answered, with the evidence level stated.
- [ ] The press release reads well to a PM, with no jargon, and its figures
      come from the model.
- [ ] The internal FAQ names the riskiest assumption and how to test it.
- [ ] Success and failure are observable, with targets.
- [ ] Every item on the screen is marked entered / computed / found /
      suggested, and no AI output reaches the model without the PM's yes.
- [ ] Every requirement has a "done when" a person can check in the app.
- [ ] Non-goals listed, and the cut order matches `demo-plan.md`.
- [ ] Demo moment and fallback described.
- [ ] New terms have a pt-BR wording a Brazilian finance team would use.

## Index

| # | PRD | Status | Tech spec |
|---|---|---|---|
| 01 | [App structure](01-app-structure.md) | approved | — |
| 02 | [Company setup](02-company-setup.md) | draft | — |
| 03 | [Product brief](03-product-brief.md) | approved | — |
| 04 | [Lever map](04-lever-map.md) | draft | — |
| 05 | [Value ideation](05-value-ideation.md) | draft | — |
| 06 | [Product pitch](06-product-pitch.md) | draft | — |

The six PRDs follow the founder's journey diagram, `PRD-Brief-Description.pdf`
(2026-11-03).
