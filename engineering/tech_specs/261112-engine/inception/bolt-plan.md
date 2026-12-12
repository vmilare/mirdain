# Bolt plan

AI-DLC stage 2.9: Delivery Planning.

The engine is a week late (the spec was due Thu 11-05). The week-1
checkpoint rule moves its build to the next free days. PRD 01's build
already shrank (sign-in is a name picker, decision log 2026-11-12), which
gives back about half a day on Tue 11-17.

| Bolt | Units | Target dates | Definition of Done | Main risk |
|---|---|---|---|---|
| E1 | U1 tree, U2 evaluator | Fri 11-13 | Every operation and every tree check has unit tests; `npm test` and `npm run typecheck` pass; learning log updated | Cycle detection and memoization are the trickiest code so far |
| E2 | U3 standard tree, U4 switch-over | Sat 11-14 | The equivalence test passes digit for digit in all three scenarios; all 126 existing tests pass; `npm run demo` and the demo script run on the engine; the old formulas are deleted | A product multiplied in a different order rounds differently in the last digits; fixed by keeping today's order exactly |
| E3 | U5 results on any tree | Mon 11-16 (morning) | Break-even on the standard tree matches 0.638 points; the ranking orders a three-input tree correctly | Bisection needs the result to move one way only; checked first, as today |
| E4 | U6 valuation | Week 3 slack, or Tue 12-01 with PRD 06 | NPV and EV/Sales tests pass with hand-worked numbers | None for the demo date; it's last on purpose |

**Saturday 11-14 checkpoint:** the engine reproduces today's numbers and
the demo runs on it (E2). If E2 isn't done, stop and finish it before PRD
01 starts on Monday; every later screen depends on it (workplan, cut rule
for 11-14).

## Sequencing rationale

Riskiest part first, then whatever unblocks the next PRD. U1-U2 are new
code with no safety net; U3-U4 prove the engine against today's numbers
before anything is built on it; U5 is what PRD 04 needs on Thu 11-19; U6
only matters for the pitch in week 5.
