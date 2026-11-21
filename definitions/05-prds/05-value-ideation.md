# PRD 05: Value ideation

- **Status:** built (2026-11-20); the founder tested it. Open: a run with a real Claude on skill v2
- **Feature:** F27, F3, F14, F20, F24 in `../03-ideation/4-feature-set.md`
- **Serves need:** N1, N2, N4 in `../03-ideation/2-underserved-needs.md`
- **Journey moment:** 3 iterate
- **Demo plan:** stage 5 in `../02-workplan/demo-plan.md`
- **Mock:** none; built directly in the app (founder, 2026-11-20)
- **Last updated:** 2026-11-20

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
