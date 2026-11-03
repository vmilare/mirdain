# Requirements

AI-DLC stage 2.3: Requirements Analysis.

- **Source PRD:** `definitions/05-prds/NN-name.md`

Turn each PRD requirement (R1, R2…) into requirements precise enough to build
and test. Keep the PRD's numbering so everything can be traced.

## Functional requirements

| # | From PRD | Requirement | How we'll verify it |
|---|---|---|---|
| FR1 | R1 | | unit test / manual check |

## Constraints from the tenets

Tick the ones that apply, and say how:

- [ ] Model code is pure, with unit tests (Tenet 1)
- [ ] Assumptions can be traced, with append-only history (Tenet 2)
- [ ] AI output never goes into the model directly (Tenet 3)
- [ ] Compares against the frozen version, not the live one (Tenet 4)
- [ ] No floating-point money (Tenet 5)
- [ ] All UI text comes from translation files, and BRL formatting follows the
      locale

## Questions

Questions for the user, with their answers once they're in.

-
