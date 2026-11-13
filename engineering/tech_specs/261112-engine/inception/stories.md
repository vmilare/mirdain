# User stories

AI-DLC stage 2.4: User Stories.

The engine has no screen of its own. These stories are the customers'
reasons for it, from `definitions/03-ideation/1-target-customer.md`
(PM, Head of Product, FP&A; the CFO reads the pitch).

## S1: Today's case still holds

As a PM, I want the Tarumã case to give exactly the same numbers on the new
engine, so that nothing I've already shown changes under me.

**Covers:** FR3, FR4, FR6, FR7

**Acceptance criteria:**
- Given the Tarumã base scenario, when the case runs on the engine, then
  payback is month 16 and the cumulative net impact at month 36 is
  R$ 18,625,318.27793997292195973380.
- Given any of the three scenarios, when both the old function and the
  engine run, then every P&L line matches in every month, digit for digit.

## S2: The model refuses a broken structure

As FP&A, I want the app to refuse a profile whose structure is wrong, and
tell me which line, so that a broken model never produces a convincing
number.

**Covers:** FR2, FR5

**Acceptance criteria:**
- Given a tree where net revenue refers to a node that doesn't exist, when
  it runs, then it stops with an error that names net revenue and the
  missing node.
- Given a tree where A depends on B and B on A, when it runs, then it stops
  with an error naming the loop.
- Given a trend that pushes retention above 100% in month 30, when it runs,
  then it stops with an error naming retention and month 30.

## S3: What moves the result, and where it breaks even

As a PM, I want to see which assumption moves the result most, and the
value at which each one stops paying back, so that I know what I have to
defend first.

**Covers:** FR9, FR10

**Acceptance criteria:**
- Given the standard tree, when break-even is asked for the retention gain
  by month 24, then it matches today's 0.638 points.
- Given three inputs with ranges, when the ranking runs, then it lists them
  by the change in the result between low and high, largest first.

## S4: The same case, valued

As a PM pitching to the CEO and investors, I want the feature's effect on
the company's value, so that the case speaks their language too.

**Covers:** FR11

**Acceptance criteria:**
- Given an incremental free cash flow of R$ 100 a month for 12 months and a
  1% monthly discount rate, when NPV runs, then it equals the sum of
  100 ÷ 1.01^m for m = 1…12, to 28 significant digits.
- Given trailing-12 incremental revenue of R$ 1,200,000 and an EV/Sales
  multiple of 3, when EV/Sales runs, then the value is R$ 3,600,000.
