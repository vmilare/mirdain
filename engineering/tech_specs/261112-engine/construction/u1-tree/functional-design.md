# Functional design: U1 tree

AI-DLC stage 3.1.

## Entities

| Entity | Field | Type | Notes |
|---|---|---|---|
| `TreeNode` | `id` | `NodeId` (string) | Unique in the tree, camelCase, e.g. `floatIncome`. Screens look up its label in the translation files by this id |
| | `unit` | `NodeUnit` | `"brl"`, `"customers"`, `"rate"`, `"month"`, `"count"`, `"multiple"`. Shown on screens; the engine doesn't convert units |
| | `bound` | `NodeBound` | `"none"`, `"fraction"` (0 to 1) or `"non-negative"`; checked every month by U2 |
| | `operation` | `Operation` | One of the thirteen shapes below |
| `DriverTree` | `name` | string | e.g. `"standard-retention"` |
| | `nodes` | `TreeNode[]` | Any order; the check works out the order to compute them in |
| `CheckedTree` | `tree` | `DriverTree` | The tree that passed the checks |
| | `order` | `TreeNode[]` | Every node, each after all the nodes it depends on |

**Operations** (a tagged union on `kind`; the fields name the nodes each
one reads):

| `kind` | Fields | Reads |
|---|---|---|
| `input` | — | nothing; its value comes from the scenario |
| `constant` | `value: string` | nothing; e.g. `"1"` |
| `sum` | `terms: NodeId[]` | each term |
| `difference` | `from`, `subtract` | both |
| `product` | `factors: NodeId[]` | each factor, multiplied left to right |
| `quotient` | `dividend`, `divisor` | both |
| `trend` | `start`, `slopePerMonth` | both |
| `compound` | `startValue`, `rate` | both |
| `switch-at` | `month`, `before`, `after` | all three |
| `in-month` | `month`, `value` | both |
| `cumulative` | `of` | it |
| `present-value` | `of`, `ratePerMonth` | both |
| `trailing-12` | `of` | it |

What each operation computes is U2's job; U1 only needs to know which
nodes each one reads.

## Rules

1. **Ids are unique.** A second node with the same id is an error naming it.
2. **Every reference exists.** A node that reads an id not in the tree is an
   error naming both: `Node "netRevenue" reads "grossRevenu", which isn't in
   the tree`.
3. **No cycles.** If nodes depend on each other in a loop, no order exists.
   The error lists every node left without an order, in the tree's own
   order: `These nodes depend on each other in a loop: a, b`.
4. **A constant is a valid number,** written as text (`"1"`, `"0.8"`), never
   a JavaScript number (tenet 5).
5. **A tree has at least one node.**
6. **The order is deterministic.** Same tree, same order (tenet 1). Among
   nodes that are ready at the same time, the one listed first in the tree
   comes first.
7. All errors are `ModelInputError`, as for today's input checks, so the
   app shows them to the person instead of logging them as bugs.

**How the order is found (Kahn's algorithm):** count, for each node, how
many distinct nodes it reads. Nodes that read nothing are ready. Take the
first ready node, put it in the order, and lower the count of every node
that reads it; any count that reaches zero makes that node ready. Repeat.
Nodes still waiting at the end are in a loop.

## Behavior

| Input | Expected output |
|---|---|
| `a` input; `b` constant "2"; `c` = product(a, b) | order `a, b, c` |
| `c` = product(a, b) listed first, then `a`, `b` | order `a, b, c` (dependencies first, whatever the listing) |
| `s` = sum(a, a) | `a` before `s`; `s` waits for `a` once, not twice |
| two nodes with id `a` | error: `Node "a" appears more than once` |
| `c` = product(a, x), no `x` | error naming `c` and `x` |
| `a` = sum(b), `b` = sum(a) | error: loop through `a, b` |
| `a` = cumulative(a) | error: loop through `a` |
| constant `"1,5"` | error naming the node and the text |
| no nodes | error: a tree needs at least one node |
