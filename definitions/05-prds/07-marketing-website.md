# PRD 07: Marketing website

> **Revision 2026-12-11 (founder's review; decision log).** Where this box and
> anything below disagree, this box wins.
>
> - **Open question answered:** the evaluator gets the delivery report
>   (`DELIVERY_REPORT.md` at the repo root) and the GitHub repository. Public
>   hosting still waits for the trademark search.

- **Status:** built (2026-11-17), at `/` in the web app; the product moved to `/app`
- **Feature:** new (not in the feature set; it presents the product, it isn't part of it)
- **Serves need:** none of the customer's; it serves the Haas evaluator
- **Journey moment:** before the journey: the first thing the evaluator sees
- **Demo plan:** section 2 in `../02-workplan/demo-plan.md`
- **Mock:** none; it follows the app's approved look and the brand kit's starter page (`../brand/website/`)
- **Last updated:** 2026-11-17

---

# Part A: Working backwards

## 1. The five customer questions

| Question | Answer |
|---|---|
| Who is the customer? | The Haas evaluator who assesses the project. Later, the same page speaks to the PMs, Heads of Product and CFOs we sell to. |
| What is their problem or opportunity? | They need to understand, in a few minutes and without a live demo, what Mírdain is, who it's for, why it beats a spreadsheet plus a chatbot, and whether it works. |
| What is the most important benefit? | One page tells the whole story, shows the real product, and leads either to the founder or into the product. |
| How do we know what they need? | Founder's call (decision log, 2026-11-17). No evidence beyond that. |
| What does the experience look like? | One scrolling page: the promise, the problem, how it works (the journey), screenshots of the real app, what it does, who it's for and which jobs it does for each of them, then two buttons: "Contact" and "Access the product". |

## 2. Press release

**Mírdain: a feature's P&L case the CFO can audit, in an afternoon.**

A Brazilian product manager with a good idea usually loses it in the CFO's
office: the spreadsheet can't say where its numbers come from. Mírdain
turns the idea into a P&L case built on the company's own past
statements, where every number comes from a tested financial model, every
assumption has an owner and a source, and AI suggests but never decides.

"I want the evaluator to see the product working, not slides about it,"
says Victor Milare, the founder.

## 3. FAQ

### Customer FAQ

- **Is the data real?** No. Every figure on the page and in the screenshots
  belongs to Tarumã, a fictional payment institution (tenet 6).
- **Can I try it?** "Access the product" opens the app with the demo case
  loaded.

### Internal FAQ

- **Why this, and why now?** The evaluator may read the project without
  seeing the live demo on 2026-12-10.
- **Which tenets are at stake?** 6 (fictional data only), 7 (no Tolkien
  imagery: the copy never explains the name), the single `APP_NAME`.
- **What's hardest?** Screenshots that stay true as the app changes: they
  are taken last, on 12-04.
- **What would make us cut it?** Nothing: it's a must, and small.

## 4. What success looks like

| When | Success looks like | Target | How we'll see it |
|---|---|---|---|
| Evaluator's review | They can say who it's for, what it does and why it's different | Yes | Their feedback |

# Part B: Definition

## 5. User stories

- As the evaluator, I read one page and understand the vision, the product
  and the customer.
- As the evaluator, I contact the founder in one click.
- As the evaluator, I open the product from the page.

## 6. Requirements

| # | Requirement | Priority | Done when |
|---|---|---|---|
| R1 | One page, in the app's look and the brand kit (logo files as they are, Jost, ruby), light and dark | must | It matches the app's sidebar and colours |
| R2 | Sections: promise, problem, how it works (company setup, brief, lever map, ideation, pitch), screenshots, what it does, who it's for and which jobs it does (PM, Head of Product, FP&A, CFO), the tenets that make it trustworthy | must | Each section is on the page |
| R3 | "Contact" opens an email to Victor Milare, victor.milare@berkeley.edu | must | Clicking opens a new email to that address |
| R4 | "Access the product" opens the app | must | Clicking lands on the app with the demo case |
| R5 | English and Portuguese, from the same translation files as the app | should | Switching language changes every line |
| R6 | Works at phone width | must | No sideways scroll at 375px |

## 7. Where each thing on the screen comes from

All text from the translation files; the name from `APP_NAME`; the
screenshots from the real app running the fictional Tarumã data.

## 8. Out of scope and cut order

- **Not in this PRD:** a sign-up form, pricing, a blog, analytics, public
  hosting (it waits for the trademark search, open decisions).
- **If late, cut in this order:** Portuguese (R5) → the tenets section.

## 9. In the demo

- **Script beat:** the demo opens on this page, then "Access the product".
- **If Claude, MCP or the web search fails:** nothing here depends on them.

## 10. Open questions

- How the evaluator reaches the page: a local run, a recording, or an
  unlisted link (open decisions, "Hosting").

## Change log

- 2026-11-17: first draft, from the founder's structure.
- 2026-11-17: built: R1 to R6. Screenshots from the prototype; retake them on
  12-04. The demo script now starts on the website.
- 2026-12-11: the founder's review: the box at the top (decision log).
