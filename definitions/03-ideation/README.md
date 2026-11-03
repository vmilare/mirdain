# Ideation: the Product-Market Fit Pyramid

Based on Dan Olsen's *The Lean Product Playbook*. The pyramid has five layers.
Each layer rests on the one below it, so work **bottom-up**. If a lower layer
changes, re-check everything above it.

```
            5. UX                     <- the product
          4. Feature set              <- the product
        3. Value proposition          <- the product
      2. Underserved needs            <- the market
    1. Target customer                <- the market
```

The bottom two layers describe the **market** (the problem space). We can't
invent them. We find them through research. The top three describe the
**product** (the solution space), which is what we design.

| File | Question it answers |
|---|---|
| `1-target-customer.md` | Who exactly is the customer, and who pays? |
| `2-underserved-needs.md` | Which of their needs are important and badly served today? |
| `3-value-proposition.md` | Which needs we'll meet better than the alternatives, and how |
| `4-feature-set.md` | Which features deliver that value, and which come first |
| `5-ux.md` | How the user experiences those features |

## Rules for this folder

- Every claim says whether it is a **hypothesis** or **validated**, and
  validated claims link to evidence in `../04-research/`.
- Every feature in layer 4 names the need in layer 2 that it serves. That's
  the "reason from the customer's point of view" required by the working
  agreements.
