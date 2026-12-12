# PRD 04: Value drivers (once "Lever map")

> **Revision 2026-12-11 (founder's review; decision log).** Where this box and
> anything below disagree, this box wins.
>
> - **R5 (build):** each market driver shows its source, link and date;
>   without one, it shows "no source" at low confidence. Mírdain Bot
>   proposes sources through the range tool, and the PM accepts.
> - **R6 (build):** the PM can hide a key metric from the ranking, with a
>   reason. Hidden metrics sit in a collapsed list with who hid them and
>   why, can be restored, and the bot stops proposing them. Adding one is
>   built.

> **Revision 2026-11-30 (decision log).** On screen the step is **Value
> drivers**: what makes the product succeed (its key metrics, ranked), then
> which of them the feature moves, up or down. Each driver hypothesis (from
> the brief's goal, the analyst or the PM) waits for the PM; the model says
> whether it helps or hurts the result. R4 now reads: the drivers the feature
> moves, with their direction and effect; the step needs at least one
> confirmed driver that helps. Where this box and the sections below
> disagree, this box wins.

> **Revision 2026-12-02 (decision log).** R3's chart becomes two tornado
> charts, contribution margin on the left and net profit on the right (after
> the product's fixed costs and the tax on profit, two new key metrics with
> standard values until company setup). Each chart shows only the metrics
> the model's tree says can move it. Each is centred on today's total and shows the result with
> the metric at each end of its range, drawn as a band (a gradient from the
> low end to the high end) with the metric's value at each end. The PM picks
> the time frame, 6, 12, 24 or 36 months (default 36); every total is added
> up over it. The list, with column headers for the low and high ends, stays
> ranked by contribution over the chosen time frame. The PM can set any
> metric's range on the screen (the PM's estimate, with where it comes
> from); Claude proposes sourced ranges first for the unsourced and
> suggested ones; each metric names the product figures it comes from, or
> is tagged "Suggested".

- **Status:** approved (2026-11-18), with the founder's answers to section 10
- **Feature:** F23, F15 in `../03-ideation/4-feature-set.md`
- **Serves need:** N2, N4 in `../03-ideation/2-underserved-needs.md`
- **Journey moment:** 2 map
- **Demo plan:** stage 4 in `../02-workplan/demo-plan.md`
- **Mock:** none; the screen is built directly in the app's approved look and reviewed there (founder, 2026-11-18)
- **Last updated:** 2026-11-18

---

# Part A: Working backwards

## 1. The five customer questions

| Question | Answer |
|---|---|
| Who is the customer? | The PM, right after the brief, and the Head of Product reviewing with them. The trigger: "I know what I want to change; where does the value actually come from?" |
| What is their problem or opportunity? | "Show what has to be true for this to work" (N4) and "help me defend where each number comes from" (N2). A PM knows the feature, not the economics of the business. They can't tell which numbers drive the company's results, so they argue about the wrong ones. |
| What is the most important benefit? | **The PM sees the few levers that create value for this company, ranked by how much they matter, and which of them the feature moves.** |
| How do we know what they need? | **Guess.** The founder's diagram (2026-11-03) and the vision's "levers, not prompts". `untested`. Test: give PMs the ranked map and ask "what would make this fail?"; watch whether they point at levers or read tables. |
| What does the experience look like? | 1. From the brief, the PM opens the lever map. 2. The app shows the value levers of the product's business (one product, e.g. Tarumã's digital account), whether or not the feature exists, from three sources: what drives value in this **domain** (payment accounts: retention, balances, card spend, cost to serve), what's moving in the **market** (competitors, rates, rules), and what the **company's** own model tracks. 3. Levers are ranked by how much the product's result changes when each one moves across its plausible range. 4. The levers the feature touches are highlighted, with the reason. The feature's own assumptions (adoption, retention gain, AI cost per conversation) are not levers: they attach to these levers in value ideation (PRD 05). 5. Each lever shows today's value, its range and its source. |

## 2. Press release

**Headline:** Mírdain shows PMs where the value in their business really comes from.

**Subheading:** For PMs at Brazilian scale-ups: a ranked map of the levers
that drive your company's results, and which ones your idea moves.

**São Paulo, 2026-12-10.** Mírdain's lever map lays out the handful of
numbers that create value for a company, ranked by how much each one
moves the result. Before any case is argued, the PM knows which levers
matter, which ones their feature touches, and where each value comes from.

**The problem.** PMs argue for features in product terms: engagement,
satisfaction, usage. The CFO thinks in what moves the P&L. Without knowing
which levers matter most for this company, the PM brings the wrong numbers,
and the conversation ends early.

**The solution.** Mírdain combines three things: how value works in the
company's domain, what's happening in its market, and what the company's
own financial model tracks. It turns them into levers, each with today's
value, a range and a source, and ranks them by their effect on the
product's result.

**Quote from us.** "The first question a CFO asks is 'which number does
this move, and by how much does that matter?'. The lever map answers it
before the meeting." (imagined), founder.

**How it works.** Finish the brief and open the map. The top levers sit
first, with the ones your feature touches highlighted. Click one to see its
value today, its range and where both come from.

**Quote from a customer.** "I thought my feature was about engagement. The
map showed me it's really about retention, and that retention is worth
more to us than anything else on the list." (imagined), a PM at a Brazilian
scale-up.

**Get started.** Open the lever map from your brief.

## 3. FAQ

### Customer FAQ

- **Where do the levers come from?** From three places, each labeled: the
  domain (how businesses like yours make money), the market (found on the
  web, with source and date), and your company's own model (from setup).
- **How is the ranking calculated?** Each lever is moved from the low to the
  high end of its plausible range, and the change in the product's result
  (its contribution margin over the next 36 months) is measured by the
  model. The bigger the change, the higher the lever.
- **Where do the ranges come from?** First, the analyst looks for a
  benchmark (a study, a competitor's published figures, a regulator's
  data) and proposes it with its source and date; you judge whether it
  applies and accept or reject it. If there's none, the range is the
  lever's low and high over your product's last 12 months. If that history
  is too flat to say anything, the range is ±10%, labelled "default range,
  no source", at low confidence.
- **Can I add or remove a lever?** You can add one, or hide one with a
  reason. Hidden levers stay visible in the history.
- **Can I change a lever's value?** Yes, with a reason; the old value stays
  in its history. Exploring values freely happens in value ideation
  (PRD 05).
- **Why is my feature linked to these levers?** The analyst proposes the
  links from your brief, each with a reason. You accept or reject them.
- **Where are my feature's own numbers, like adoption?** Not on the map.
  The map is your product's business as it is today. Your feature's
  assumptions come in value ideation (PRD 05), where each one attaches to
  the lever it moves: "retention gain among feature users" attaches to
  monthly retention.
- **Is this the same as my product's dashboard?** It starts from the same
  numbers. The dashboard (PRD 01) shows the KPIs as they are; the map
  turns them into levers, each with a range, and ranks them.

### Internal FAQ

- **Why this, and why now?** It's the bridge between the brief (words) and
  value ideation (numbers). Without it, ideation has nothing to move.
- **What's the riskiest assumption, and how do we test it this week?** That
  a ranking by "effect on the product's result" means something to a PM. It
  may only mean something to Finance. Test: show the ranked map to a PM and
  a CFO, and ask each what they'd do with it.
- **Which tenets are at stake, and how does this respect them?** Tenet 1:
  the ranking is computed by the model, never by AI. Tenet 2: each lever
  has a value, unit, source, owner, confidence and date. Tenet 3: market
  levers and feature links are suggested until the PM accepts them.
- **What's hardest to build, and does it fit the deadline?** The engine
  has to model the product's baseline as driver formulas (levers), with a
  feature as a change on top of it. Today's model only computes the
  feature's incremental P&L. The engine (2026-11-12) is a driver tree
  described as data, so the product's baseline is a second standard tree
  with its own tests. Without a signed profile, the levers use the
  product's figures entered in PRD 01, and the screen says so.
- **What are we choosing not to do?** A full company-wide driver tree;
  levers for sectors other than payment accounts.
- **What would make us cut it?** It isn't cut; if late, it ships with the
  top five levers and without market levers.

## 4. What success looks like

| When | Success looks like | Target | How we'll see it |
|---|---|---|---|
| Demo day | The audience sees which lever matters most for Tarumã, and why | The top lever named and explained in under a minute | Demo run |
| Customer conversations | PMs use the map to answer "what would make this fail?" | 3 of 5 PMs point at a lever, not a table | Watching them use the mock or the app |
| After the demo | A Head of Product asks for the map for their own product | 1 request | Follow-ups |

**Failure looks like:** PMs read the ranking but go back to arguing about
features. Then the map becomes a side panel of value ideation, not a step.

---

# Part B: Definition

## 5. User stories

- As a PM, I want to see the value levers of my business in one place, so
  that I know which numbers matter before I argue for my feature.
- As a PM, I want the levers ranked by how much they change my product's
  result, so that I focus on what the CFO cares about.
- As a PM, I want to see which levers my feature moves and why, so that my
  case is about the right numbers.
- As a Head of Product, I want each lever's source and owner, so that I can
  challenge the weak ones before the CFO does.

## 6. Requirements

| # | Requirement | Priority | Done when |
|---|---|---|---|
| R1 | The map lists value levers, each labeled by source: domain, market or company | must | Tarumã's map shows levers from all three sources, each with its label |
| R2 | Each lever shows today's value, unit, plausible range, source, owner and confidence | must | Clicking any lever shows all six |
| R2b | The range comes, in this order: an accepted benchmark the analyst found (with source and date, suggested until the PM accepts it); else the lever's low and high over the product's last 12 months; else ±10% labelled "default range, no source", at low confidence. The range's origin is shown | must | Tarumã's retention shows a benchmark range once the PM accepts one; before that, its 12-month range (98.50%–98.83%) with that source |
| R3 | Levers are ranked by how much the product's contribution margin over the next 36 months changes across each lever's range | must | The order matches the model's computation, and the change (in R$) is shown next to each lever |
| R4 | The levers the feature moves are highlighted, each with the reason; links are suggested until accepted | must | The Pix feature highlights retention and cost to serve, with reasons, after the PM accepts them |
| R5 | Market levers come with their source and date | should | Every market lever shows a link and a date |
| R6 | The PM can add a lever, or hide one with a reason | could | A hidden lever leaves a history entry |
| R7 | Without a signed company profile, the levers use the standard template's baseline for the product, and the screen says so | must | A case with no setup shows the notice and still ranks |
| R8 | The map holds one product's business levers only. The feature's own assumptions are not levers; they attach to a lever in value ideation (PRD 05) | must | Tarumã's map shows retention, balances, card spend, cost to serve and CAC, and no feature-only numbers such as adoption |

## 7. Where each thing on the screen comes from

| What the screen shows | Kind | From |
|---|---|---|
| Domain levers | computed | The engine's template for the sector (a fixed, tested library) |
| Company levers and their values | entered | The signed company profile (PRD 02): the same inputs as the product dashboard (PRD 01, section 7) |
| Market levers and their values | found | The web, with source and date; suggested until the PM accepts |
| Range of each lever | entered or found | The PM, the profile, or a sourced benchmark |
| Ranking and the change shown per lever | computed | The model |
| Links between the feature and levers | suggested | The analyst, from the brief; accepted by the PM |

- Changes keep their history. Money in BRL, rounded only when shown. Both
  languages.
- **Terms (pt-BR):** value lever = *alavanca de valor*; lever map = *mapa de
  alavancas*; plausible range = *faixa plausível*.

## 8. Out of scope and cut order

- **Not in this PRD:** dragging levers to explore (PRD 05), scenarios
  (PRD 05), sectors other than payment accounts, a company-wide driver tree.
- **If late, cut in this order:** adding and hiding levers (R6) → market
  levers (R5) → keep only the top five levers.

## 9. In the demo

- **Script beat:** after the brief. "Where does value come from at Tarumã?"
  Open the map: retention at the top, then balances and card spend; the Pix
  feature highlights retention and AI cost.
- **What the audience sees:** a ranked, sourced picture of the business,
  with the feature placed on it.
- **If Claude, MCP or the web search fails:** domain and company levers
  don't need Claude. Market levers and feature links are pre-loaded as
  proposals.

## 10. Open questions

- None left. Answered 2026-11-18 by the founder: the product's result is
  its contribution margin over the next 36 months (the case's horizon);
  ranges come from a benchmark the analyst finds and the PM accepts, else
  the last 12 months of the product, else ±10% labelled unsourced (R2b).

## Change log

- 2026-11-03: first draft, from the founder's journey diagram.
- 2026-11-04: interpretation confirmed by the founder: the map shows the
  business levers of one product; the feature's assumptions attach to them
  in value ideation (new R8). Ranking is by the product's result; without
  setup, the standard template's baseline (R7). Linked to PRD 01's
  dashboard.
- 2026-11-12: the company's main goal (PRD 02 R2) selects the branch of
  the driver tree whose levers are highlighted; ranges come from sourced
  studies (decision log, 2026-11-12). Ranking metric still open.
- 2026-11-18: approved by the founder. Ranked by the 36-month contribution
  margin (R3); ranges: benchmark found by the analyst and accepted by the
  PM, else 12-month history, else ±10% unsourced (R2b); R4's example fixed
  to retention and cost to serve (AI cost is a feature assumption, R8); no
  separate mock.
- 2026-12-11: the founder's review: the box at the top (decision log).
