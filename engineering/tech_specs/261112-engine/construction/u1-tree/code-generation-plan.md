# Code-generation plan: U1 tree

AI-DLC stage 3.5. Claude writes the code and its tests, one step at a time.

## Steps

### Step 1: `engineering/codebase/src/model/engine/tree.ts`
- [x] Done
- **Purpose:** the shape of a driver tree: nodes, units, bounds and the
  thirteen operations; `dependenciesOf`, which lists the nodes an operation
  reads.
- **Structure:** one `interface` per operation, joined into the `Operation`
  union; `TreeNode`, `DriverTree`; `dependenciesOf` with a `switch` on
  `kind` that ends in an exhaustiveness check.
- **New concept:** exhaustive `switch` checked with `never`. Tagged unions
  themselves are in the 2026-10-29 log, §9.
- **Test:** `tree.test.ts`: every operation lists the right dependencies.

### Step 2: `engineering/codebase/src/model/engine/check-tree.ts`
- [x] Done
- **Purpose:** check a tree before it runs (rules 1-5) and return the order
  to compute it in (rule 6).
- **Structure:** `checkTree(tree): CheckedTree`; small helpers for the
  index of nodes by id, the references, and the order (Kahn's algorithm).
- **New concept:** `Map`, a lookup table from a key to a value.
- **Test:** `check-tree.test.ts`: one test per row of the behavior table in
  `functional-design.md`.
