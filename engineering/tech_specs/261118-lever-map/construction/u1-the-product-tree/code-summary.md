# Code summary: U1 the product tree

- **`stock` operation:** last month × rate + inflow, from a start value (`tree.ts`, `operations.ts`, `evaluate.ts`). Tests: by hand, and "with no inflow, the same as compound".
- **`STANDARD_PRODUCT_TREE`:** a payment account.
  - **Inputs:** 11, the levers plus the starting customers.
  - **Customers:** a stock with a retention trend.
  - **Revenue:** float income + interchange income, then taxes.
  - **Costs:** cost to serve per user and acquisition (new users × CAC).
  - **Result:** monthly and cumulative contribution. `PRODUCT_RESULT_NODE` is the cumulative contribution in month 36.
- **Tests:**
  - month 1 by hand (Tarumã: R$ 55,585,280 of contribution);
  - customers against the closed form;
  - the 36-month total against a loop (about R$ 2.33 billion);
  - the trend lowers it.

| Requirement | Tests |
|---|---|
| FR1 stock | `evaluate.test.ts` (2), `tree.test.ts` (1) |
| FR2 the product tree | `standard-product-tree.test.ts` (5) |
