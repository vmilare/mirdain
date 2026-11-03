# definitions/

The heart of the project: **what** we build, **for whom**, and **why**. If code
and this folder disagree, this folder wins until it is updated on purpose.

| Folder | Answers | Feeds into |
|---|---|---|
| `01-problem-statement/` | What problem are we solving, and for whom? A one-page summary of the pyramid. | Everything below |
| `02-workplan/` | Where are we, and what comes next? What's decided (`decision-log.md`) and what's still open (`open-decisions.md`)? | Planning |
| `03-ideation/` | What is the product? Product-Market Fit Pyramid, layers 1-5, plus the demo scenario. Its rules are in `03-ideation/README.md`. | PRDs |
| `04-research/` | What evidence do we have? Desk research and customer interviews. | Ideation, problem statement |
| `05-prds/` | What exactly does one feature do, and how do we know it worked? | `engineering/tech_specs/` |

## How a feature travels

1. The **problem statement** says why the product exists at all.
2. **Research** produces evidence: desk sources and customer conversations.
3. **Ideation** turns evidence into the pyramid, from target customer up to UX.
4. A **PRD** picks one slice of the feature set and defines it precisely.
5. The PRD becomes an intent in `engineering/tech_specs/`, and then code.

The first prototype (blocks B0-B7) was built straight from the feature set
and `engineering/tech_specs/plan.md`, before PRDs existed. PRDs apply to new
work from now on.

## Status markers

The same as the discovery rules in `03-ideation/README.md`: every hypothesis
is `untested`, `supported` or `rejected`, with the evidence that set it.
Behavior beats opinion, and opinion beats our own guess.
