# PRD NN: <Feature name>

- **Status:** draft | review | approved | shipped | cut
- **Feature:** F? in `../03-ideation/4-feature-set.md`
- **Serves need:** N? in `../03-ideation/2-underserved-needs.md`
- **Journey moment:** 0 setup | 1 brief | 2 map | 3 iterate | 4 defend | 5 track
- **Demo plan:** screen ? in `../02-workplan/demo-plan.md`, section 5
- **Mock:** link to the mock screen
- **Last updated:** YYYY-MM-DD

How to write this is in `README.md`. Fill the parts in order: Part A works
backwards from the customer, Part B turns it into something we can build.
Delete the hints in italics.

---

# Part A: Working backwards

## 1. The five customer questions

*Answer each in one or two sentences. If one can't be answered, stop here:
the feature isn't ready for a PRD.*

| Question | Answer |
|---|---|
| Who is the customer? | *Role (PM, Head of Product, CFO) and the moment that triggers this.* |
| What is their problem or opportunity? | *In their words, from the need. Not our solution.* |
| What is the most important benefit? | *One benefit. If you list three, pick one.* |
| How do we know what they need? | *Evidence: guess, opinion or behavior, and where it comes from. Status: untested, supported or rejected.* |
| What does the experience look like? | *Three to five steps from the customer's side. Link the mock.* |

## 2. Press release

*Written as if the feature were live, dated on the day it ships (the demo
date for demo features). Under one page, in words a PM would forward to a
colleague: no jargon, no internal terms. Any figure must be one the model
computes for the demo case. Quotes are imagined: mark them so they are never
mistaken for evidence.*

**Headline:** *The product name and the benefit, in one line.*

**Subheading:** *Who it's for and what they get, in one sentence.*

**São Paulo, YYYY-MM-DD.** *Summary: what it is and why it matters, in two
or three sentences.*

**The problem.** *What the customer struggles with today, and what that
costs them.*

**The solution.** *How this feature removes the problem, from the
customer's point of view.*

**Quote from us.** *"…" (imagined), founder. Why we built it.*

**How it works.** *How the customer starts and what they see, in a few
steps.*

**Quote from a customer.** *"…" (imagined), a PM at a Brazilian scale-up.
The benefit in their words.*

**Get started.** *One sentence: what the reader does next.*

## 3. FAQ

### Customer FAQ

*What a PM, Head of Product or CFO would ask after reading the press
release. Answer as we'd answer them. Usually four to eight questions.
Questions that often come up here:*

- *Do I have to fill in everything before I see a result?*
- *Where does this number come from, and can I change it?*
- *What does the AI see, and can it change my case on its own?*
- *What do I do when I don't have the data?*

### Internal FAQ

*What we ask ourselves. Answer honestly, including "we don't know".*

- **Why this, and why now?** *Against the other features waiting.*
- **What's the riskiest assumption, and how do we test it this week?**
- **Which tenets are at stake, and how does this respect them?**
- **What's hardest to build, and does it fit the deadline?**
- **What are we choosing not to do?**
- **What would make us cut it?**

## 4. What success looks like

*Concrete signals, each with a target and how we'll see it. Prefer
something a customer does over something they say.*

| When | Success looks like | Target | How we'll see it |
|---|---|---|---|
| Demo day | *What the audience understands or does.* | | |
| Customer conversations | *A behavior to watch.* | | |
| After the demo | *A business signal, e.g. asks for a pilot.* | | |

**Failure looks like:** *the signal that tells us the bet was wrong, and
what we'd do then.*

---

# Part B: Definition

## 5. User stories

*Three to six. The persona comes from `../03-ideation/1-target-customer.md`.*

- As a <role>, I want <action> so that <outcome>.

## 6. Requirements

*Something a person can check in the app. No tables, endpoints or
algorithms: those belong in the tech spec.*

| # | Requirement | Priority | Done when |
|---|---|---|---|
| R1 | | must / should / could | |

## 7. Where each thing on the screen comes from

*Entered by the PM, computed by the model, found (source and date) or
suggested by AI (waiting for the PM). Nothing else is allowed.*

| What the screen shows | Kind | From |
|---|---|---|
| | entered / computed / found / suggested | |

*Then only the tenet rules that apply here, in the customer's terms: history
kept, frozen version, BRL rounding, both languages. Delete what doesn't
apply.*

## 8. Out of scope and cut order

- **Not in this PRD:**
- **If late, cut in this order:** *must agree with `demo-plan.md`, section 9.*

## 9. In the demo

- **Script beat:**
- **What the audience sees:**
- **If Claude, MCP or the web search fails:**

## 10. Open questions

-

## Change log

- YYYY-MM-DD: first draft.
