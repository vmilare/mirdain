# PRD 05: Value sizing (once "Value ideation")

> **Revision 2026-12-11 (founder's review; decision log).** Where this box and
> anything below disagree, this box wins.
>
> - **R10 (must, build):** every risk kept names an owner (any user; the PM
>   by default), with history. Value sizing can't be finished with a risk
>   that has no owner. The pitch shows who answers for each.
> - **R11 (build):** a progress strip at the top of value sizing, counted
>   from R22's checks. Each item jumps to what's open. It never says
>   "ready".
> - **R20, extended (build):** each cost picks the product P&L line it lands
>   on (default: the product's main cost line). Company projections and the
>   workbooks follow.
> - **R21 (build):** a driver's band can be edited from its panel, with a
>   reason. The change belongs to the product, and value drivers' ranking
>   updates.
> - **R12:** break-even is measured against the main goal's month (the bar
>   went on 2026-12-04).
> - **Still to do:** a run with a real Claude on the current skill, R26
>   included.

> **Renamed 2026-11-30 (decision log):** on screen the step is **Value
> sizing**, how much each confirmed value driver moves. Nothing else
> changes.

> **Revision 2026-12-02: goals with evidence (decision log).** Value
> sizing is where the PM and the analyst ideate how the feature moves each
> confirmed driver: the model shows what's at stake, the analyst brings
> studies, analogues and the company's own data, the PM sets a goal (by
> default who it reaches × how much it moves them, a frame the analyst can
> adapt) and its defence. Section R holds the new requirements. Where it
> and the sections after it disagree, section R wins.

- **Status:** built (2026-11-20); the founder tested it. **Revision of 2026-12-02 (section R) approved by the founder the same day.** Open: a run with a real Claude on skill v2
- **Feature:** F27, F3, F14, F20, F24 in `../03-ideation/4-feature-set.md`
- **Serves need:** N1, N2, N4 in `../03-ideation/2-underserved-needs.md`
- **Journey moment:** 3 iterate
- **Demo plan:** stage 5 in `../02-workplan/demo-plan.md`
- **Mock:** none; built directly in the app (founder, 2026-11-20)
- **Last updated:** 2026-12-02

---

# Section R: Revision 2026-12-02, sizing goals with evidence

## R.1 Why

- **Value sizing is where the PM and the analyst ideate together** how
  the feature moves each confirmed value driver, settle on a **goal** for
  it, and gather what defends that goal to Finance (founder, 2026-12-02).
- **The template doesn't fit any feature but the demo's.** Value sizing
  runs the chatbot case's fixed template, so "Pix for seniors" is asked
  for a chatbot user share, Pix adoption in the chatbot and an AI cost per
  conversation. Only Claude's cards can create those assumptions, so
  without Claude the step is stuck with an empty "feature's bet".
- **Two models.** Value drivers runs on the product's model (contribution,
  net profit, each metric's band); value sizing on the older retention
  model. The band the PM just agreed on plays no part in sizing.

## R.2 The experience

Value sizing shows one panel per confirmed driver ("How Pix for seniors
moves monthly retention ↑"), worked in four parts, plus a panel for the
feature's costs.

1. **What's at stake (the model).** Today's value and the band from value
   drivers; what each step of improvement is worth ("+0.1 pt of retention
   = R$ X of net profit over 36 months"); the **break-even** ("to pay back
   within the company's bar, retention must rise at least 0.05 pt across
   the product"). Before any study, the PM knows how big the goal must be.
2. **Evidence (the analyst).** Claude brings cards for this driver, each
   with source, date and what it found:
   - **Study:** academic or industry research ("simplified interfaces
     raised 12-month retention of users over 60 by 4 to 7%").
   - **Analogue:** a company that did something similar, and its result.
   - **Your own data:** from the product's figures or the brief's
     research ("customers over 60 churn at 2.1% a month, against 1.5%").

   Each card says **how strong** the evidence is (a test with a control
   group, a before-and-after comparison, a survey, expert opinion) and
   **how comparable** (same country, same customers, same product), and
   what the finding means on the driver's scale, as a proposal. Strength
   suggests the goal's confidence.
3. **The goal (the PM decides).** By default every driver's goal has two
   factors, each with pessimistic, base and optimistic values:
   - **Who it reaches:** the share of customers the feature affects.
   - **How much it moves them:** the effect among those reached, in the
     driver's unit.

   The model multiplies them into the driver's change across the product.
   Studies report effects among users; Finance reads the product; the
   split connects the two. The analyst proposes a goal from the evidence;
   the PM adopts or adapts it and becomes its owner. Every goal cites the
   evidence cards it rests on, or the PM's written reason. The model draws
   the goal's three scenarios on the driver's band and flags any beyond it.
4. **The defence (both).** Claude adds what the CFO will ask, each with an
   answer pointing at the evidence or the break-even, always starting with
   the classic trap: users who choose a feature already stay longer, so
   only a test with a control group shows the effect. The model shows the
   result (net profit, payback, the three scenarios side by side), each
   number traceable to a goal and its evidence, ready for the pitch.

**The analyst can adapt the frame on the fly.** When reach × effect hides
something that matters for this driver, the brief or the product, Claude
proposes a different breakdown for that driver, with why. Examples:
- reach split into its steps, so a brief risk becomes a factor: customers
  over 60 × find simple mode × keep using it × effect among users ("seniors
  may never find simple mode" is now a number the PM sizes);
- a different shape for a different driver: new users a month =
  invitations sent × acceptance rate.

A breakdown is 2 to 6 factors multiplied together, each with a name, a
unit and why it's there. The **model checks** the units end in the
driver's unit and refuses one that doesn't. The PM accepts or dismisses it;
the default stays until they accept, and they can go back to it. Values of
factors that carry over are kept; history keeps every frame.

**The rollout comes first, and the PM defines it** (founder,
2026-12-02). Before any goal, the PM says **when the feature launches**
and **how fast it reaches its users**: the share of the target users it
has reached by each month after launch (adoption, once per feature).
Each driver's goal adds **how long the new behaviour takes to settle**
(the transition, per driver). The model applies a goal month by month as
reach × adoption so far × effect × transition so far, and the costs per
customer follow adoption. The analyst can propose both curves with
evidence; the PM decides them. No default stands in for them.

**Costs** (the squad with payroll charges, running costs such as a cost
per user a month, one-off costs) are proposed by the analyst and decided
by the PM in their own panel: without them there is no payback.

## R.3 Requirements

| # | Requirement | Priority | Done when |
|---|---|---|---|
| R12 | **What's at stake, per confirmed driver:** today's value, its band, the net profit each step of improvement is worth, and the break-even change that pays back within the company's bar, all computed by the model | must | Pix for seniors' retention panel shows the break-even before any goal exists |
| R13 | **Evidence cards per driver:** study, analogue, your own data; each with source, date, finding, strength (control-group test, before-and-after, survey, expert) and comparability (country, customers, product), and the finding on the driver's scale as a proposal. Adopted or dismissed like any card; dismissed ones stay visible | must | Three kinds of evidence card on Pix for seniors' retention, each with its strength |
| R14 | **The goal, by default reach × effect,** three values per factor; the analyst proposes it, the PM adopts or adapts it and becomes its owner. Works with no analyst: the PM types the values | must | With Claude off, the PM sizes Pix for seniors' retention by hand |
| R15 | **The analyst adapts the frame on the fly:** a breakdown of 2 to 6 factors for one driver, each with unit and why; the model checks the units; the PM accepts or dismisses it; the default stays until then and can come back; history keeps every frame | must | Claude's "over 60 × find simple mode × keep using it × effect" is accepted, and the brief's risk shows as a factor |
| R16 | **Every goal is defended:** it cites at least one evidence card or carries the PM's written reason | must | A goal with neither can't be kept |
| R17 | **One model.** The case runs on the product's model: with each driver moved by its goal from launch month, ramped up, minus without, less the feature's costs. The result is the change in **net profit**. The scenarios vary only the goals and costs, never the business (decision 2026-11-20). The chatbot template retires | must | Pix for seniors asks for no chatbot assumption; the demo case's chatbot figures become goals and costs |
| R18 | **The band check:** each scenario drawn on the driver's band; beyond its end it's flagged and kept only with the PM's reason | must | Pushing the optimistic goal past the band shows the flag and asks why |
| R19 | **The defence:** CFO questions with answers (challenge cards), risks, and the result with each number traced to its goal and evidence | must | The base scenario's payback links back to the retention goal and its studies |
| R20 | **Costs panel:** squad (with payroll charges), running costs, one-off costs, proposed by the analyst or typed by the PM | must | Pix for seniors has a payback once its costs are in |
| R23 | **The rollout, defined by the PM:** launch month and months to full adoption (per feature), and months for the behaviour to settle (per driver goal); required before the case runs; proposed by the analyst or typed by the PM, with history | must | Pix for seniors shows no break-even until its rollout is set; changing the adoption months moves payback |
| R24 | **The analyst's first draft (founder, 2026-12-02).** One proposal with the rollout, a goal for every confirmed driver and the costs, shown in place in the suggested look with the model running on it; the PM changes any value live, then keeps the draft with the changes or dismisses it. Keeping fills only what the PM hasn't set | must | Pix for seniors: a draft appears in place, a value changed before keeping is the one saved, and the step can be finished |
| R25 | **The target (founder, 2026-12-02).** For each confirmed driver, the value the feature commits to bring it to and by which month. The analyst suggests it in its draft; without one, the base scenario once fully in place is suggested; the PM sets it (or picks a scenario, or types their own), with history. The step needs a target per driver | must | Pix for seniors shows the analyst's suggested target; Ana sets 98.57% by month 9 |
| R26 | **The analyst runs when the step opens (founder, 2026-12-02).** Entering value sizing starts the PM's own Claude in the background (option A, triggered by the app) for the first pass: structure, research, evidence, a draft with suggested targets, CFO questions. The screen shows it working and what it said; "Ask the analyst" continues the conversation | must | Moving Pix for seniors to value sizing brings a draft in place within minutes, with no prompt in Claude Desktop |
| R21 | **Ranges can be edited here:** the product's band can be edited from a driver's panel, since this is where a wrong band shows up; the change belongs to the product | should | Editing the band in value sizing updates value drivers |
| R22 | **Finishing value sizing:** the rollout is set (R23); every confirmed driver has a goal with three values per factor, its behaviour transition, an owner and its defence (R16); costs are in; every flag beyond a band has a reason; every card is adopted or dismissed. Replaces "every feature assumption has an owner" | must | Pix for seniors can be finished once its retention goal and costs are in |

R9's three scenarios now hold three values per goal factor and cost.
R11's case progress counts goals resting on evidence.

## R.4 The analyst (skill and MCP)

- **Order of the conversation:** read what's at stake (`get_case` returns
  the break-even per driver); bring evidence (`propose_evidence`); propose
  a goal from it (`propose_goal`, values per factor, citing the cards);
  adapt the frame only when it helps (`propose_frame`); challenges and
  risks (`propose_insight`); costs (`propose_goal` on the costs panel).
- **Rules in the skill:** never invent a study; give every finding its
  source and date; say plainly when evidence is observational; show the
  arithmetic from a study's finding to the driver's scale; propose a new
  frame only when the default hides a real risk or doesn't fit the driver,
  and before proposing its values, so a frame isn't built backwards from a
  wanted number; never put a business number (today's retention, balances)
  in a goal: those come from value drivers.

## R.5 What we're choosing not to do

- **Frames with sums and branches.** A product of factors reads as one
  line; branches come after the demo, on the same engine.
- **Varying the business in the scenarios:** unchanged (2026-11-20).
- **A simplification to record:** a goal changes the product's average
  for the driver; the old template followed feature users and other
  customers as two groups. The tech spec measures the difference on the
  demo case before any screen is built.

## R.6 Demo

Pix for seniors, live: the retention panel shows the break-even; Claude
brings a study, an analogue and Tarumã's own churn by age; it proposes
reach × effect, then adapts the frame so "find simple mode" becomes a
factor; Ana adopts the goal citing two cards; the optimistic case sits
near the band's edge; the CFO's first question is answered with the
pilot. The demo case is rebuilt on goals and costs, so its figures change
and the press release's numbers are rechecked. Fallback: Ana types the
goal by hand (R14), with pre-seeded evidence cards.

## R.7 Questions answered (founder, 2026-12-02)

1. **The case's result is net profit**, the right-hand tornado's line.
2. **The demo case moves onto goals and costs**: one model. Its payback
   and value change; the press release's numbers are rechecked after the
   build.
3. **Company setup moves down the cut order, cash burn and runway with
   it** (02 R11 needs the company's financials).

## R.8 Cost and schedule

About 3 days: the model (goals, frames and their unit check, with minus
without, break-even per driver) with the equivalence measurement; storage,
API and MCP; the screen; the skill and demo data; a click-through. Company
setup (PRD 02) moves down the demo plan's cut order to make room.

---

# The PRD as approved on 2026-11-20

(Section R above wins where they disagree.)

> **Revision, 2026-11-20 (founder's review; decision log).**
> - **One source for every number.** The case's baseline numbers (active
>   customers, retention and its trend, balances and yield, card spend,
>   interchange, tax rate) come from the product's levers (PRD 04) and are
>   read-only in ideation; to change one, reopen the lever map. Ideation
>   explores only the **feature's own assumptions** (chatbot share and
>   adoption, retention gain, conversations, Pix value, AI cost, fraud and
>   error losses, squad and payroll, one-off security cost), each attached
>   to a lever it moves. R5 "drag a lever" means drag a feature assumption.
> - **Four card kinds for the demo (R2):** analogue, benchmark range,
>   challenge, risk. Option, question, conflict and next step come after
>   the demo.
> - **Adopting a card (R4) depends on its kind.** A benchmark range becomes
>   an assumption's three values, owned by whoever adopts it, with source
>   "AI suggestion". An analogue, challenge or risk carries no number:
>   adopting files it as considered, and the pitch (PRD 06) cites it.
>   Dismissed cards stay visible.
> - **Finishing ideation:** every analyst card adopted or dismissed, and
>   every feature assumption has an owner. The PM still decides when to
>   continue; the app never says the case is ready.
> - **Open questions answered:** the result strip measures against the
>   company's bar (company goals come with PRD 02); risks are listed, not
>   costed (a risk that costs money is already an assumption, such as the
>   fraud and error loss rate); until company setup, the P&L uses the
>   standard template and says so (R7).
> - **Claude's skill v2** reads the feature's current step and uses that
>   step's tools (on 2026-11-20 Claude proposed a case assumption when asked
>   for lever proposals).

---

# Part A: Working backwards

## 1. The five customer questions

| Question | Answer |
|---|---|
| Who is the customer? | The PM, working the case with the analyst, after the lever map. The trigger: "I see the levers; now how does my feature create value, and what could go wrong?" |
| What is their problem or opportunity? | "Is my idea worth pursuing?" (N1), "show what has to be true" (N4), "help me defend each number" (N2). Today the PM either tweaks a spreadsheet alone, without knowing what others did, or asks a chatbot that answers in paragraphs with numbers nobody can check. |
| What is the most important benefit? | **The PM sees, as they think, how their idea creates value and what it risks, on the company's own P&L, with a partner that brings examples and options.** |
| How do we know what they need? | **Guess.** The founder's direction (vision, 2026-11-03): a visual thinking partner, not prompts back. `untested`. Test: show a visual analyst card and a plain chat answer to the same question; ask which one they'd forward to their Head of Product. |
| What does the experience look like? | 1. The case and the analyst sit side by side. 2. The analyst brings cards: who did this elsewhere and with what result, a benchmark range, options for shaping the bet, challenges, risks, next steps. Each shows its effect on payback before the PM decides. 3. The PM drags a lever and sees the P&L, payback and break-even move at once. 4. They keep what they believe, with a reason. 5. They set a pessimistic, base and optimistic value for each lever, inside ranges taken from published studies, and compare the three scenarios on the company's own P&L lines. |

## 2. Press release

*Figures come from the current Tarumã demo data, computed by the model.
Recheck them once the demo data and the company profile change.*

**Headline:** Mírdain gives every PM a sharp analyst and numbers the CFO can audit.

**Subheading:** For PMs at Brazilian scale-ups: see how your idea creates
value and what it risks, test options live, on your company's own P&L.

**São Paulo, 2026-12-10.** Mírdain's value ideation pairs the PM with an AI
analyst that researches what others did, proposes options and challenges
the weak spots, while every number comes from a tested model. The PM drags
a lever and the P&L, payback and break-even move instantly, in the
company's own lines.

**The problem.** Testing an idea today means hours in a spreadsheet, alone,
or a chatbot answer full of numbers nobody can trace. Neither tells the PM
what others learned, what the real risks are, or which assumption will sink
the case.

**The solution.** The analyst brings the world in: who launched something
similar, how it went, how this company differs. Every idea arrives as a
short visual card that shows what it would do to the numbers. The PM moves
levers, compares scenarios and keeps what they believe. Nothing changes the
case without their decision.

**Quote from us.** "AI should be creative about ideas and never about
numbers. Here it's both a sharp analyst and honest." (imagined), founder.

**How it works.** In Tarumã's Pix case, the base scenario pays back in
month 16. The analyst points out that the case assumes a 1-point retention
gain, and that it only needs 0.638 points to pay back by month 24. Then it
proposes a pilot with a control group to measure it. The PM compares "pilot
first" with "launch to all" side by side and picks one.

**Quote from a customer.** "It showed me three banks that already launched
this, what they got, and why our customers are different. Then it showed me
exactly how much that difference costs." (imagined), a PM at a Brazilian
scale-up.

**Get started.** Open value ideation from the lever map.

## 3. FAQ

### Customer FAQ

- **Where do the analyst's facts come from?** From the web and your own
  files, each with its source and date. Without a source, it's shown as a
  hypothesis, never as a fact.
- **Can the analyst change my case?** No. It proposes; each card waits for
  you to adopt, adapt or dismiss it. Dismissed cards are kept, so the CFO
  can see what was considered.
- **When I drag a lever, did I change the case?** No, you're exploring.
  "Keep this value" asks for a reason and adds it to the lever's history.
- **Whose P&L is this?** Your company's: its lines, taxes and logic, from
  company setup. Without setup, it's the standard template, and it says so.
- **How many scenarios can I make?** Three: pessimistic, base and
  optimistic. Each lever's range comes from published studies and data,
  with sources, and you pick the value for each scenario.
- **What about goals like NPS or brand awareness?** They reach the P&L
  through a stated link (for example, NPS → retention). The analyst brings
  studies that bound that link, and you own the value you pick.
- **Where do I chat with the analyst?** For now, in your own Claude, next
  to the app. Its cards appear here.

### Internal FAQ

- **Why this, and why now?** It's the heart of the vision and of the demo:
  "it thinks with me".
- **What's the riskiest assumption, and how do we test it this week?** That
  PMs want a proactive, visual analyst more than an answer. Test: the card
  vs chat comparison above.
- **Which tenets are at stake, and how does this respect them?** Tenet 1:
  every number on screen is computed by the model, including the effect
  shown on a card; AI never writes a number into the case. Tenet 3: cards
  are suggestions until adopted, and the adopter becomes the owner. Tenet 2:
  keeping a value requires a reason and adds history.
- **What's hardest to build, and does it fit the deadline?** Instant
  feedback when dragging, on the company's own P&L, and the effect preview
  on each card. Both need the engine to run very fast on every change, on
  the profile from PRD 02.
- **What are we choosing not to do?** Chat inside the app (vision option B;
  the demo uses option A). A proactive analyst that works while the PM is
  away.
- **What would make us cut it?** Nothing; it's a must. The effect preview
  can be cut (section 8).

## 4. What success looks like

| When | Success looks like | Target | How we'll see it |
|---|---|---|---|
| Demo day | The audience sees an AI idea turn into an exact number before anyone decides | One card adopted live, with its effect on payback shown first | Demo run |
| Customer conversations | PMs forward or screenshot a card | 3 of 5 PMs prefer the card to the chat answer | Interview notes |
| After the demo | A PM asks to run their own idea through it | 2 requests | Follow-ups |

**Failure looks like:** PMs read the cards but don't adopt any, or say they
don't trust web findings. Then cards shrink to challenges and next steps on
the PM's own data, and the market scan becomes optional.

---

# Part B: Definition

## 5. User stories

- As a PM, I want the analyst to show me who did something similar and what
  happened, so that my case rests on more than my guess.
- As a PM, I want to see what each suggestion does to payback before I
  adopt it, so that I decide with the consequence in front of me.
- As a PM, I want to drag a lever and see the P&L move at once, so that I
  feel which assumptions matter.
- As a PM, I want the risks of my idea laid out with owners and mitigations,
  so that the CFO sees I've thought about what can go wrong.
- As a PM, I want to compare scenarios side by side, so that I can propose
  the shape of the bet the CFO is most likely to fund.
- As a PM, I want to see how far my case has come, so that I know when it's
  ready to pitch.

## 6. Requirements

| # | Requirement | Priority | Done when |
|---|---|---|---|
| R1 | The case and the analyst panel side by side; the result strip (net impact, payback, break-even against the bar) always visible | must | Matches the approved mock |
| R2 | Analyst cards, visual and short: analogue or market scan, benchmark range, option, challenge, question, conflict, risk, next step; each opens with "so what for your case" | must | The Tarumã case shows at least one card of each kind |
| R3 | Every fact on a card has a source and date; computed, found and suggested content look different | must | A reviewer can tell the three apart on any screen |
| R4 | Each card can be adopted, adapted or dismissed; adopted cards become assumptions owned by the adopter; dismissed ones stay visible | must | The history shows the adoption with owner and source "AI suggestion" |
| R5 | Dragging a lever updates the P&L, payback and break-even at once, and saves nothing | must | No visible delay on the demo laptop; reloading shows the saved value |
| R6 | "Keep this value" asks for a reason and adds it to history | must | The old value and the reason appear in the lever's history |
| R7 | The P&L uses the company's own lines from company setup | must | Tarumã's case shows the same line names as its budget model |
| R8 | Each card shows its effect on payback before it's adopted | should | "Payback moves from month 16 to month 22" on a range card |
| R9 | Three scenarios, pessimistic / base / optimistic: each lever and proxy link holds three values inside a sourced range; the three results sit side by side | must | Tarumã's case shows all three, each with payback and value (DCF and EV/Sales), and each value traces to its range card |
| R10 | Risks listed with owner and mitigation | should | Fraud, wrong recipient and prompt injection appear with owners |
| R11 | Case progress: how many levers rest on evidence instead of guesses, and which ones the CFO is most likely to attack. The PM decides when the case is ready; the app never says so | should | Tarumã's case shows, for example, "7 of 10 levers rest on evidence", and the count rises when evidence is added |

## 7. Where each thing on the screen comes from

| What the screen shows | Kind | From |
|---|---|---|
| P&L, payback, break-even, effect on a card, scenario results | computed | The model, on the company profile |
| Lever values the PM keeps, and their reasons | entered | The PM |
| Analogues, benchmarks, market facts | found | The web or the PM's files, with source and date |
| Options, challenges, questions, conflicts, next steps, risks | suggested | The analyst; waiting for the PM |
| Explored (dragged) values | entered, not saved | The PM, until they keep them |
| Case progress (levers on evidence, likely CFO targets) | computed | The evidence and confidence of each lever, and the lever ranking |

- History kept for every kept value and adopted card. Money in BRL, rounded
  only when shown. Both languages.
- **Terms (pt-BR):** value ideation = *ideação de valor*; analyst =
  *analista*; keep this value = *manter este valor*; scenario = *cenário*;
  break-even = *ponto de equilíbrio*.

## 8. Out of scope and cut order

- **Not in this PRD:** custom named scenarios, chat inside the app, a proactive analyst working in
  the background, flags that Claude reads later, Monte Carlo or
  probabilistic ranges.
- **If late, cut in this order:** risks with owners (R10, keep them as
  cards) → case progress (R11) → effect preview (R8). The three
  scenarios (R9) are never cut.

## 9. In the demo

- **Script beat:** the heart of the demo. In Claude: "Is Pix through our
  chatbot a good idea?" Cards land in the panel: three banks that launched
  it, a benchmark range below the case's adoption, the observational-data
  challenge. Ana drags the retention gain to the break-even line, adopts the
  pilot option, and compares "pilot first" with "launch to all". The case
  progress rises as evidence lands: the cue to move to the pitch.
- **What the audience sees:** an analyst's work turning into exact numbers,
  with the PM deciding every step.
- **If Claude, MCP or the web search fails:** pre-seeded cards from the desk
  research (Nubank, Itaú, Banco do Brasil, with sources) are already in the
  panel; continue from adopting one.

## 10. Open questions

- None left. Answered 2026-11-20 by the founder (revision at the top): four
  card kinds; the result strip measures against the company's bar; risks
  are listed, not costed.

## Change log

- 2026-11-03: first draft, from the founder's journey diagram.
- 2026-11-03: added R11, case progress (from the vision: iteration ends
  when the PM decides, and the app shows how far the case has come).
- 2026-11-12: R9 becomes three fixed scenarios, a must; ranges come from
  sourced studies, including proxy links for NPS and awareness (decision
  log, 2026-11-12).
- 2026-11-20: approved with the founder's revision: one source for every
  number, four card kinds, adoption by kind, the ideation gate, no mock.
- 2026-12-02: section R, goals with evidence: per driver, what's at
  stake, evidence cards (study, analogue, own data, with strength and
  comparability), the goal as reach × effect by default, a frame the
  analyst adapts on the fly, every goal defended; one model (the
  product's); costs panel. Replaces the same day's "sizing chains" draft.
- 2026-12-02: R24, the analyst's first draft, shown in place and tweaked
  with the model before the PM keeps it.
- 2026-12-02: R25, the target per driver (suggested by the analyst, set by
  the PM); R26, the app starts the analyst when the step opens.
- 2026-12-11: the founder's review: the box at the top (decision log).
