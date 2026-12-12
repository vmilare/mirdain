# PRD 08: New products

> **Revision 2026-12-11 (founder's review; decision log).** Where this box and
> anything below disagree, this box wins.
>
> - Sections 1 to 9 predate the launch plan, built on 2026-12-04 (change
>   log). This box and the change log win.
> - **R2 (build), rewritten:** Mírdain Bot proposes the new product's driver
>   tree from the engine's building blocks: configuration, never code. The
>   tree check rejects one that isn't valid, and the PM accepts it. The
>   digital account's tree stays as the fallback when Claude is off.
> - **The launch plan** keeps one value per key metric; the uncertainty
>   lives in the goals and the costs.
> - **Costs** land on the line each one picks (PRD 05 R20).
> - **Open question answered:** the demo's new product is Tarumã
>   Investments.

- **Status:** built (2026-12-04); reviewed by the founder on 2026-12-11 (box at the top)
- **Feature:** new (reverses "whole new products come later", decision log 2026-10-29)
- **Serves need:** N2 in `../03-ideation/2-underserved-needs.md`
- **Journey moment:** 1 brief to 4 defend, for a product instead of a feature
- **Demo plan:** section 2 in `../02-workplan/demo-plan.md`
- **Mock:** pending
- **Last updated:** 2026-11-17

---

# Part A: Working backwards

## 1. The five customer questions

| Question | Answer |
|---|---|
| Who is the customer? | The PM (or Head of Product) proposing a product the company doesn't sell yet. FP&A checks it; the CFO approves it. |
| What is their problem or opportunity? | A new product has no history to stand on, so its case is the easiest to wave through and the easiest to knock down. They need its own P&L, and its effect on the company's. |
| What is the most important benefit? | The same journey as a feature, ending in the new product's P&L, the company's pro forma with and without it, and its implementation status. |
| How do we know what they need? | Founder's call (decision log, 2026-11-17). Reasoning only; to test in interviews. |
| What does the experience look like? | In Products, "Create a new product" opens a brief. The journey (lever map, ideation, pitch) runs as for a feature. The product then sits in the hypothetical products list, with its implementation status, until the CFO approves it. |

## 2. Press release

**Propose a whole new product, and show the CFO what it does to the company.**

Mírdain now handles products that don't exist yet. The PM starts from a
short brief; the analyst brings analogues and benchmark ranges for every
driver, since there's no history; the model builds the product's P&L from
zero and adds it to the company's pro forma statements, in three scenarios.

## 3. FAQ

### Internal FAQ

- **What's hardest to build?** The engine measures change against a "do
  nothing" baseline. A new product needs a second standard tree whose
  baseline is zero, unit-tested like the first (tenet 1).
- **Which tenets are at stake?** 1 (only the model produces numbers) and 2
  (every assumption traced): with no history, every input is a benchmark
  or a guess, and its confidence must say so.
- **What would make us cut it?** If the second tree isn't tested by 11-25,
  hypothetical products show only their brief and status.

## 4. What success looks like

| When | Success looks like | Target | How we'll see it |
|---|---|---|---|
| Demo | A new product's case changes the pro forma and the runway | Yes | Click-through |

# Part B: Definition

## 5. User stories

- As a PM, I create a hypothetical product and build its case with the
  same journey as a feature.
- As FP&A, I see what the new product does to the company's pro forma and
  runway in each scenario.

## 6. Requirements

| # | Requirement | Priority | Done when |
|---|---|---|---|
| R1 | "Create a new product" in Products opens its brief (PRD 03's core, with the product's customer, need and value proposition) | must | A product can be created and lands in the hypothetical list |
| R2 | A new-product standard tree: the product's own P&L from zero (customers acquired, retained, revenue and cost per customer, launch cost) | must | Unit tests cover it, as for the retention tree |
| R3 | Hypothetical products list, each with its implementation status (PRD 01, R16) | must | The list shows each product's step |
| R4 | The product's base case feeds the company's pro forma (PRD 02, R12) | should | Adding it changes the pro forma |

## 7. Where each thing on the screen comes from

Every number from the engine; every input an assumption with a source,
owner and confidence. Analogues and ranges come from the analyst as
suggestions (tenet 3).

## 8. Out of scope and cut order

- **Not in this PRD:** cannibalization of existing products, a portfolio
  comparison.
- **If late, cut in this order:** the pro forma link (R4) → the lever map
  and ideation for products (brief and pitch only).

## 9. In the demo

- **Script beat:** after the Pix feature, briefly: "the same works for a
  product Tarumã doesn't sell yet."
- **If Claude, MCP or the web search fails:** pre-seeded analyst cards.

## 10. Open questions

- Which new product Tarumã proposes in the demo.

## Change log

- 2026-11-17: first draft, from the founder's structure.
- 2026-12-04: Products like Features (decision log, 2026-12-04): All
  products in blocks, the product page's own P&L, a product's own P&L lines
  (proposed by the product team, accepted by Finance), and features landing
  on their product's lines. New product asks whether it's sold today; a
  product not sold yet lands in All products. Its journey from a zero
  baseline ("3B") is next.
- 2026-12-04 (later): a new product starts with its launch case (its first
  feature, at the brief); Products › Implementation shows new products by
  their launch case's step (R1, R3). Open: R2, the engine from a zero
  baseline. A product not sold yet has no monthly figures, so its levers'
  "today's values" are missing and value drivers and sizing can't run.
- 2026-12-04 (evening): R2 built. A launch plan (the product team's
  values for the key metrics, sourced, with history; Finance reads); the
  launch case runs from a zero baseline; value drivers rank on the plan;
  drivers are optional; the case joins the forecast, lands on the new
  product's lines, grossed up at the case's tax rate, and becomes the
  product's own P&L (projected years, base scenario). Limits: the plan has
  one value per metric (scenarios differ only through costs and goals), a
  case's costs land on one cost line, and the product tree is still the
  digital account's (balances, yield, card spend).
- 2026-12-11: the founder's review: the box at the top (decision log).
