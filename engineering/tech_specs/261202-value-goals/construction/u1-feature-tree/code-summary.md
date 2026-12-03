# U1 the feature tree: code summary

## What was built

| File | What it does |
|---|---|
| `src/model/engine/tree.ts` | New operation `ramp` (start month, months to full): 0 before, then k/months up to 1; 0 months is a step. `renameReads`: the same operation reading renamed nodes, used to copy a tree under a prefix |
| `src/model/engine/operations.ts`, `evaluate.ts` | `computeRamp` and its dispatch |
| `src/model/sizing/frame.ts` | Factors, frames, `defaultDriverFrame` (reach × effect), `frameProblems`: 2–6 factors for a driver (1–6 for a cost), ids that fit a node id, exactly one factor in the result's unit, the rest shares or counts |
| `src/model/sizing/feature-tree.ts` | `composeFeatureTree`: the product's inputs once (today's values); its formulas twice (`without.*`, `with.*`); in "with", each driven input becomes today ± (factors multiplied × adoption so far × transition so far); costs (per customer, monthly, one-off) come off before the tax on profit; `netImpact`, `cumulativeNetImpact`, `incrementalNetRevenue`. Internal nodes end in `$…`, so a factor id can't collide with them |
| `src/model/sizing/feature-case.ts` | `runFeatureCase` (three scenarios, payback, value through `withValuation`), `findDriverBreakEven` (the driver's goal replaced by one number, searched with `findInputBreakEven`), `goalChange`, `checkAgainstBand` |

Tests: 3 for `ramp`, 7 for frames, 13 for the feature case. The key one:
a goal in place from month 1 gives exactly the net profit difference of the
product's own tree run with the driver moved (same digits). 484 tests in all.

## FR9: the demo case, old model vs new

Pix through the chatbot, same values as the old template: reach = chatbot
users (35%) × Pix adoption (30%); effect = the retention gain among them
(1 pt base); costs = squad × 1.8 (payroll), AI and fraud per customer
reached, security in month 1; launch in month 4. Business at today's
values from value drivers. Bar: pay back by month 12.

| Base scenario | Old model | New, step at launch | New, 6 months to adopt, 3 to settle |
|---|---|---|---|
| Payback | month 16 | month 20 | month 23 |
| Net impact at 36 months | R$ 18.6M (before tax on profit) | R$ 9.8M after tax (R$ 14.9M before) | R$ 7.4M after tax (R$ 11.2M before) |
| Pessimistic / optimistic payback | never / month 10 | never / month 12 | never / month 15 |
| Break-even to pay back by month 12 | 1.43 pt among feature users | 0.19 pt across the product = 1.80 pt among feature users | 0.31 pt = 2.91 pt among feature users |

Why the new numbers are lower, largest first:

1. **The tax on profit** (34%): the old result stopped before it. Net
   profit is the result the founder chose.
2. **Cost to serve:** each customer kept costs R$ 4.80 a month to serve,
   which the old template left out (it counted only revenue).
3. **The product's average instead of two groups** (the simplification
   recorded in PRD 05, R.5): customers who retain better compound apart
   from the rest, so following them as their own group keeps more of them.
   A rough hand estimate (no trend, no new users): about 15% fewer
   customers kept by month 36 with the average, less in earlier months. The
   average is the cautious side.
4. **Costs per customer reached now include the new users** who join and
   adopt the feature, not only today's customers.

The rollout matters too: six months to adopt and three to settle move the
base payback from month 20 to 23.

Decision for the founder: keep the product average for the demo (one
model, the cautious side), or follow the reached customers as their own
group for drivers that compound (retention), at about half a day more.
Claude recommends the average for the demo, recorded as a known
simplification, and the group version after it.
