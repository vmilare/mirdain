# User stories

AI-DLC stage 2.4: User Stories. Ana Souza (PM), Rafael Costa (Head of
Product), Carla Mendes (Finance, reads).

## S1: One number, one source

As a Head of Product, I want the case to use the same numbers as the lever
map, so that the CFO never finds two values for the same thing.

**Covers:** FR1, FR2, FR3

- Given the Pix case, when Ana opens Ideation, then retention, balances,
  card spend, interchange and taxes show the lever map's values, marked
  "from the lever map", with no way to change them there.
- Given Claude proposes a new interchange rate for the case, then the
  proposal is refused, and the message points to `propose_lever_range`.
- Given Ana reopens the lever map and accepts a different value, when she
  comes back to Ideation, then the case uses it.

## S2: Feel which assumptions matter

As a PM, I want to drag my feature's assumptions and see payback move at
once, so that I learn where my case is fragile before the CFO does.

**Covers:** FR7, FR8, FR10

- Given Ideation, when Ana drags the retention gain from 1 point towards
  0.6, then the result strip and the P&L follow without delay, and the
  payback against the bar changes as she drags.
- Given she lets go and reloads, then the saved values are back.
- Given she clicks "Keep this value" and writes why, then the assumption
  has a new revision with her reason, and it appears in the decision
  record.

## S3: Think with the analyst

As a PM, I want the analyst's cards next to my case, each saying what it
means for my numbers, so that my case rests on more than my guess.

**Covers:** FR4, FR5, FR6, FR15

- Given the fallback, then the panel shows three analogues, a benchmark
  range, two challenges and a risk, each with its source and date.
- Given the benchmark range, then it says "payback moves from month 16 to
  month N" before Ana decides.
- When she adapts it (changes the base value) and adopts it, then the
  assumption's history shows her as owner, with "AI suggestion, adapted".
- When she adopts the Nubank analogue, then it's filed as considered; when
  she dismisses a challenge, it stays, struck through.

## S4: Shape the bet

As a PM, I want the three scenarios side by side with payback and value,
so that I can propose the bet the CFO is most likely to fund.

**Covers:** FR9, FR11

- Given the case, then three columns show payback, 36-month net impact,
  DCF value and EV/Sales value, and the P&L uses the standard template's
  lines, saying so.

## S5: Finish, and say what was decided

As a PM, I want ideation to be finished only when every card has my
decision, so that the pitch shows what I considered.

**Covers:** FR12, FR13

- Given a card still waits, then "Continue to Pitch" is disabled and the
  finish panel says how many.
- Given every card is decided, then Ana continues; opening the finished
  Ideation step shows its decisions read-only.
- Given Carla (Finance), then she reads everything and sees no controls.

## S6: Claude follows the journey

As a PM, I want Claude to know which step my feature is at, so that its
proposals land where I can decide them.

**Covers:** FR14

- Given a real Claude connected through MCP, when Ana asks "what's next for
  Pix?", then Claude calls `get_journey` first and proposes cards for the
  current step only.
