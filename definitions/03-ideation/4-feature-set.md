# 4. Feature set

Status: draft. The full list is an open decision. See
`../02-workplan/open-decisions.md`.

Every feature names the need it serves (from `2-underserved-needs.md`).
Features without a need don't get built.

| # | Feature | Serves | Demo? | Notes |
|---|---|---|---|---|
| F1 | **Assumption register:** each assumption has a value, unit, source, owner, confidence (low/medium/high) and last-updated date, with an append-only history | N2 | Yes | Tenet 2 |
| F2 | **P&L projection** from assumptions, using a deterministic, tested model | N1 | Yes | Scope of P&L lines is still open |
| F3 | **Scenarios:** create and compare alternative assumption sets | N3 | Yes | |
| F4 | **Frozen version (orçado):** commit a projection so it can't be edited | N5 | Yes | Tenet 4 |
| F5 | **Actuals input:** manual monthly entry, and CSV/Excel upload using a downloadable template | N5 | Yes | Decided 2026-10-17. Excel can be cut if time runs short. |
| F6 | **Projected vs actual comparison** against the frozen version | N5 | Yes | |
| F7 | **AI challenges and suggestions:** propose hypotheses and challenge assumptions. A suggestion becomes an assumption only after a human accepts it. | N4 | Maybe | Tenet 3. Not designed yet, and there are no AI API calls until it is. |
| F8 | **Case export or presentation view** for the CFO meeting | N1, N4 | ? | Idea only |

## Cross-cutting requirements

These aren't features, but every feature must meet them:

- The UI is in English, with pt-BR as an option. All text comes from
  translation files.
- Currency is BRL. Number and date formats follow the selected language.
- Single user, with no login.
