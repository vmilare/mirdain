# Code summary: U2 product figures and levers

## What was built

- **Four new product figures:** `averageBalance`, `yieldKept`, `cardSpend`, `interchangeRate`. The demo's 12 months of the digital account have them. Its revenue is now rebuilt from them every month, rising from R$ 21.59 to R$ 22.40 per user.
- **`LEVERS`:** the payment-account library (10 levers, each with a label and a unit). `LeverId` is read from it with `keyof typeof`; `isLeverId` is its type predicate.
- **`lever_ranges`:** accepted benchmarks, append-only.
- **`getProductLevers`:** for each lever, today's value, source, owner and confidence, plus its range. Figures recorded by the company have confidence high.
  - **Retention** = 1 − churned ÷ active at start.
  - **The trend** is the slope of the retention history.
  - **Cost to serve per user** = cost ÷ average users.
  - **CAC** = spend ÷ new users.
  - **The tax rate** is the standard template (11.25%) until setup.
  - **The starting customers** are reported apart: a fact, not a lever.
  - **Missing levers** are listed (partner credit has no revenue drivers).

## Decisions

- **"Flat" history means it never moved** (revised during the build). A threshold of 1% of today's value called retention's 98.50%–98.83% flat, though 0.3 points are worth millions. The ±10% default is clamped to 0–1 for fractions.

| Requirement | Tests |
|---|---|
| FR3 figures | `load-demo.test.ts` |
| FR4 levers, FR5 ranges, FR10 notice flag | `lever-service.test.ts` (8) |
