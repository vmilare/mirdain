# User stories

AI-DLC stage 2.4: User Stories. Persona: the PM (Ana), with the Head of
Product reviewing; the CFO reads the result in the pitch
(`definitions/03-ideation/1-target-customer.md`).

## S1: Know how big the goal must be

As a PM, I want to see, for each driver my feature moves, what's at stake
and the break-even, so that I know how ambitious the goal has to be before
I look at any study.

**Covers:** FR6, FR7, FR14, FR23

**Acceptance criteria:**
- Given Pix for seniors with retention ↑ confirmed and no goal yet, when I
  open value sizing, then its panel shows today's retention, its band, the
  prize at the band's edge and the change that pays back within the bar.

## S2: Gather evidence with the analyst

As a PM, I want the analyst to bring studies, analogues and our own data,
each saying how strong and how comparable it is, so that I can pick a goal
I can defend.

**Covers:** FR17, FR21, FR22, FR23

**Acceptance criteria:**
- Given Claude proposes a study, when I open the panel, then the card
  shows its finding, source, date, strength and comparability, and I can
  adopt or dismiss it.

## S3: Set the goal, by hand or from a proposal

As a PM, I want to set who the feature reaches and how much it moves them,
with three values each, so that the case says what has to be true.

**Covers:** FR1, FR11, FR19, FR23, FR25

**Acceptance criteria:**
- Given no analyst, when I type reach and effect for retention, citing a
  reason, then the result strip and scenarios appear.
- Given a goal proposal citing two evidence cards, when I accept it, then
  I own both factors' values and the goal shows what it rests on.
- Given a goal with no cited card and no reason, when I keep it, then it's
  refused with why.

## S4: Adapt the frame when the default hides something

As a PM, I want the analyst to propose a better breakdown for a driver,
so that a risk from my brief becomes a number I size.

**Covers:** FR1, FR10, FR18, FR23

**Acceptance criteria:**
- Given Claude proposes "over 60 × find simple mode × keep using it ×
  effect", when I accept it, then the goal shows four factors and the
  default stays in the history.
- Given a proposed frame with two money factors, then it's refused on
  arrival with the reason.

## S5: Stay inside what the business has seen

As a PM, I want to see my goal on the driver's band, so that I notice an
ambition beyond anything the product has shown, and explain it.

**Covers:** FR8, FR12, FR23, FR27

**Acceptance criteria:**
- Given an optimistic goal past the band's end, then it's flagged and
  can be kept only with a reason.

## S0: Say how the feature rolls out

As a PM, I want to set when the feature launches, how fast it reaches its
users, and how long each new behaviour takes to settle, so that the case
follows the transition I expect, not a jump on launch day.

**Covers:** FR2, FR3, FR13

**Acceptance criteria:**
- Given no rollout, when I open value sizing, then the rollout panel asks
  for it and no break-even is shown yet.
- Given 12 months to full adoption instead of 3, then payback moves later.

## S6: Cost the feature

As a PM, I want to enter the feature's costs and when it launches, so
that the case has a payback.

**Covers:** FR4, FR13, FR20, FR24

**Acceptance criteria:**
- Given a squad cost and an AI cost per customer reached, when I keep
  them, then payback appears in the three scenarios.

## S7: Finish with a defended case

As a PM, I want the step to finish only when every goal is valued, owned
and defended, so that what reaches the pitch holds up with Finance.

**Covers:** FR15

**Acceptance criteria:**
- Given a factor without an owner or a goal without defence, then
  "Continue to Pitch" is disabled and names what's missing.
