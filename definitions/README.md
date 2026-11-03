# definitions/

The heart of the project: **what** we build, **for whom**, and **why**. If code
and this folder disagree, this folder wins until it is updated on purpose.

| Folder | Answers | Feeds into |
|---|---|---|
| `01-problem-statement/` | What problem are we solving, and for whom? | Everything below |
| `02-workplan/` | How do we get to the demo by 2026-12-31? What is decided, and what is still open? | Planning each week |
| `03-ideation/` | What is the product? This follows the Product-Market Fit Pyramid. | PRDs |
| `04-research/` | What evidence do we have? Desk research and customer research. | Ideation, problem statement |
| `05-prds/` | What exactly does one feature do, and how do we know it worked? | `engineering/tech_specs/` |

## How a feature travels

1. The **problem statement** says why the product exists at all.
2. **Research** produces evidence: desk sources and conversations with
   customers.
3. **Ideation** turns evidence into the pyramid, from target customer up to UX.
   Each layer cites its evidence.
4. A **PRD** picks one slice of the feature set and defines it precisely.
5. The PRD becomes an intent in `engineering/tech_specs/`, following the
   AI-DLC-style flow, and only then becomes code.

## Status markers

Use these at the top of every document so it's clear how much to trust it:

- `Status: draft`: written, not yet reviewed by the user.
- `Status: hypothesis`: the user agrees with it, but there is no customer
  evidence yet.
- `Status: validated`: backed by evidence in `04-research/`, with links.
