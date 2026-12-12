	

# Product vision

Status: untested. Written 2026-11-03 from the founder's direction, revised
the same day. This file says **what the application is expected to do** for
the PM, as an experience. Features (`definitions/03-ideation/4-feature-set.md`)
and screens (`definitions/03-ideation/5-ux.md`) follow from it, not the other
way round. `CLAUDE.md` holds the short version.

## In one sentence

> A sparring partner for product bets: the PM brings an idea and what they
> already know, the application turns it into the few assumptions the P&L
> depends on, in the company's own financial language, then challenges,
> enriches and stress-tests them with the PM until the case is one the CFO
> can audit.

## The promise

The PM never starts from a blank spreadsheet, and never receives a
yes-or-no answer. They get three things no other tool gives together:

1. **A partner that brings the world in.** It knows who tried something
   similar, where it worked, and why this case may differ. It proposes
   options the PM hadn't considered.
2. **A picture of what has to be true.** It doesn't give a wall of text.
   The case is shown as levers: the handful of assumptions that carry it,
   each with its value, its range, the line it must stay above, and the
   evidence behind it.
3. **Numbers that hold up.** Every number comes from a tested, deterministic
   model, adapted to the company's own financial model and proven against
   it. Every assumption has an owner and a source, and the approved version
   is later checked against reality.

## The journey: a setup and five moments

```
  0. COMPANY SETUP  (once per company, optional, led by Finance)
  the company's Excel model ──► agent proposes a company profile ──►
  reconciled against the spreadsheet ──► signed off by FP&A
                                   │  every case now speaks the company's language
                                   ▼
  1. BRIEF        2. MAP           3. ITERATE          4. DEFEND        5. TRACK
  PM tells   ──►  the app    ──►   the app takes  ──►  one story,  ──►  approved
  what they       proposes the     over: analogues,    three formats    version vs
  know            levers           options,            for Finance      actuals
                                   challenges; PM      and Tech
                                   decides
                       ▲                │
                       └────────────────┘  every decision reshapes the map
```

### 0. Company setup: the application learns the company's numbers

Every company keeps its own financial model in Excel: its P&L lines, its tax
regime, how it counts churn, how it recognizes revenue. A business case that
ignores it is the first thing the CFO rejects ("that's not how we calculate
churn here"). Setup makes the application speak that language before the
first case is built.

**Who and when.** Once per company, before the first brief or at any time
later, usually led by FP&A or the controller. It is optional: without it,
the application uses its standard templates and says so.

**What the company brings.** Its current financial model (the budget or the
FP&A model, as .xlsx), with formulas, not just values.

**What an agent does with it.** An AI agent reads the workbook and adapts
the application to it, **by writing a company profile, never by changing
the application's code.** The engine that computes every number stays the
same, tested engine for every customer. Only what it's applied to changes.

| Level                | What the profile captures from the company's model                                                                                                                    |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Structure**  | P&L line names, order and grouping, so every case uses the company's own chart of accounts                                                                            |
| **Parameters** | Tax regime and rates, payroll charges, unit costs, baseline metrics. Each becomes an assumption with its source: "your model, sheet *Budget 2027*, cell F14"        |
| **Logic**      | How the company computes churn, revenue and cohorts, expressed in a form the engine can compute (for example, combinations of tested building blocks). What doesn't fit is flagged for a human, never improvised |

**How the agent works:**

1. **Read.** It reads formulas and structure, and points out what will
   cause trouble: hard-coded numbers, circular references, hidden sheets,
   links to other files.
2. **Propose.** It drafts the profile, citing the cell behind every
   mapping. Like every AI output, the profile is a proposal.
3. **Reconcile.** It runs the engine on the company's own inputs and
   compares the result with the spreadsheet, line by line: *"We reproduce
   your 2027 budget to the centavo, except line 14, because it uses a
   hard-coded adjustment."* This is the proof: the profile is accepted only
   when the numbers match, or the differences are explained.
4. **Sign off.** A person in Finance approves the profile and becomes its
   owner.

**Keeping it current.** When the company's model changes (a new budget
cycle, a new tax regime), the agent reads it again and proposes an updated
profile. Cases in progress can move to the new profile, with every changed
number shown. Frozen versions keep the profile they were approved with.

**Why both departments want it:**

- **For Finance:** cases arrive in their own structure and logic, already
  reconciled with their model. Reviewing a case means checking its
  assumptions, not rebuilding its arithmetic.
- **For Product:** the PM's case speaks the CFO's language from the first
  draft. "That's not how we calculate it here" stops being the reason a
  case dies.
- **For both:** product and finance share one model of the company. The
  numbers they argue about are the assumptions, which is where the argument
  belongs.

### 1. Brief: what the PM brings

The brief follows the Product-Market Fit Pyramid (Dan Olsen, *The Lean
Product Playbook*), from the bottom up, plus the company context. Each
answer has a job: it becomes part of the model, or evidence behind it.

**The core, asked at the start.** These are needed to model the case. A
sentence or two each is enough, and a rough answer is fine. Together they
say who the bet is for, why it should work, what it costs and what it must
earn back:

| Brief section               | Key questions to the PM                                                                                                                                                                                    | What it becomes in the case                                                                        |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| **Company context**   | What does the company sell, to whom, at what size? Which business model and tax regime? What are today's numbers for the product you want to change? (After company setup, most of this is already known.) | The baseline ("do nothing"), the P&L lines and taxes, the benchmarks that apply                    |
| **Target customer**   | Who exactly is affected? Which segment, how many?                                                                                                                                                          | The size of the segment: who the levers act on                                                     |
| **Underserved need**  | What problem do they have? How do they solve it today, and what does that cost them?                                                                                                                       | Why adoption should happen, and how strong it could be                                             |
| **Value proposition** | Why is your change better than what they use now, including competitors?                                                                                                                                   | The expected effect: more usage, less churn, more revenue per customer                             |
| **The ask**           | What do you need: team, time, budget, one-off costs? A rough estimate is enough ("one squad, about six months")                                                                                            | The cost lines. Without them there is no net impact to compute                                     |
| **The bar**           | What must the case achieve to be approved: the payback the CFO expects, a budget cap, your manager's goals? If you're not sure, say what you think the bar is                                              | What the case is tested against: break-even, payback target, and "what has to be true" to clear it |

**Optional, at any moment of the journey.** The PM adds them when they
exist, at the start or weeks later. Each one sharpens the case when it
arrives:

| Brief section                       | Key questions to the PM                                                                     | What it becomes in the case                                                     | If it doesn't exist yet                                                                                                     |
| ----------------------------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| **The change**                | What exactly changes for the user? Show it: Figma file, prototype, screens or a description | The kind of initiative, its cost drivers, and the friction that limits adoption | The application works from the value proposition and the closest analogues, assumes typical friction, and labels it a guess |
| **Evidence you already have** | Customer research, interviews, surveys, internal data, past experiments                     | The source and confidence of each assumption                                    | Levers start from analogues and benchmarks, at low confidence                                                               |

**The brief must never feel like homework:**

- **Missing inputs never stop the analysis.** The application goes on
  with what it has, says plainly what it had to assume, and turns each gap
  into a next step (see *Refine*, below).
- **Attach, don't retype.** The PM drops in what already exists: the
  Figma link, the research report, the baseline spreadsheet, the deck from
  the last planning cycle. The application reads them.
- **Questions come when they matter.** The application asks about a gap at
  the moment it changes the result, and says why it is asking ("this decides
  whether the case pays back").

### 2. Map: from the brief to the levers

From the brief, the application proposes the shape of the case: the kind of
initiative, the P&L lines it touches, and the levers that drive it. **Every
lever points back to where it came from:**

```
Pix adoption among chatbot users      30%     ← your Q3 survey, question 7
Churn reduction, feature users        0.4 pts ← your guess (no evidence yet)
AI cost per conversation              R$0.12  ← vendor quote attached by Tech
```

A lever with no source is labeled a guess, openly. The PM sees, on one
screen, what the case rests on and which parts are solid and which are hope.
Dragging a lever moves the P&L, payback and break-even at once, so the PM
*feels* which assumptions matter before anyone argues about them.

### 3. Iterate: the application takes over

This is the heart of the product. Once the map exists, the application
stops waiting for instructions and starts working on the case with the PM.
It uses AI to be **creative about ideas**, and the model to stay **exact
about numbers**. It comes back with six kinds of moves, each a card the PM
can adopt, adapt or dismiss:

| Move                | What the application says (illustrative)                                                                                                                                                                                                                                                                                    |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Analogue**  | "A digital bank in Australia launched payments through its assistant; active usage rose in the first three months [source]. But their customers were already heavy chat users, and yours mostly use the chatbot for support. Suggested range for adoption: 10-25%, not 30%."                                                |
| **Option**    | "Three ways to shape this bet: (A) all customers at once; (B) a pilot with 5% of chatbot users and a control group; (C) only customers who already send Pix weekly. B costs less up front and turns your weakest assumption into evidence in 8 weeks."                                                                      |
| **Challenge** | "Your churn gain compares users and non-users of the chatbot. Engaged customers do both, so this overstates the effect. The CFO will ask."                                                                                                                                                                                  |
| **Question**  | "You haven't said what Pix limits apply in the chat. It changes the fraud-loss line. What's the plan?"                                                                                                                                                                                                                      |
| **Conflict**  | "Your survey says 40% would use it; your chatbot logs show 6% of conversations already ask for a Pix. Which one do you trust, and why?"                                                                                                                                                                                     |
| **Refine**    | "Your two weakest levers are adoption and churn gain, and both are guesses. Cheapest next step: count Pix requests in last quarter's chatbot logs (1-2 days, internal data). Strongest next step: a pilot with a control group (8 weeks). Either one would narrow your payback range more than anything else you could do." |

**Refine: next steps that make the numbers better.** Whenever a lever rests
on a guess or a missing input, the application proposes how to firm it up.
Next steps are ranked by how much they would narrow the result, against the
effort they cost:

- **No screens yet:** "Sketch the flow and test it with five customers: it
  tells you whether they understand sending Pix by chat (adoption lever)."
- **No research:** "Look at what you already have: chatbot logs, support
  tickets, app analytics. Then a short in-app survey."
- **Rough ask:** "Your cost is one number. Ask Tech to split it into team,
  time and infrastructure, and to own it: it's your third-biggest lever."
- **Unconfirmed bar:** "The 18-month payback is your own estimate. Confirm
  it with your Head of Product: the case passes at 18 months and fails at
  12."

When the PM comes back with the result, the lever's source and confidence
change, and the map shows the case getting firmer.

What makes these moves different from a chatbot's answer:

- **Each card shows its effect before the PM decides.** "If you adopt this
  range, payback moves from month 19 to month 27; break-even still holds."
  The AI proposes; the model computes the consequence.
- **Analogues are sourced and compared.** An analogue comes with its source
  and with *how it differs* from the PM's customers. A claim without a source
  is never shown as fact.
- **The PM decides, and owns.** Adopting a card turns it into an assumption
  the PM owns, with the AI and its source recorded. Dismissing it is recorded
  too, so the CFO can see what was considered and rejected.
- **Point or talk.** The PM can steer by moving a lever, flagging a card
  ("wrong: our churn data says otherwise") or simply asking. Chat is always
  one click away, and it is anchored to what's on screen: asking "why?" on a
  card or a lever starts a conversation about that thing, not a blank one.

Iteration ends when the PM says so, not when the AI runs out of ideas. The
application shows how far the case has come: how many levers rest on
evidence instead of guesses, and which ones the CFO is most likely to
attack.

### The analyst at the PM's side (Map and Iterate)

During Map and Iterate, the application behaves like a **thinking partner**:
a sharp junior analyst who researches the web, distills what matters, and
puts it on screen as something the PM can see in a glance. It doesn't paste
paragraphs; it shows briefs, charts and examples. It doesn't wait to be
asked; it comes back with what it found.

**One screen, two halves.** The case on one side, the analyst on the other,
always in sync:

```
┌─ THE CASE ─────────────────────────────┬─ THE ANALYST ──────────────────────┐
│ Pix in the chatbot · Draft             │ ◆ New: 3 implementations found     │
│ Net impact R$ 4.1 M · Payback month 19 │ ┌────────────────────────────────┐ │
│ ▁▂▃▅▆▇█  (moves as levers move)        │ │ PIX BY CHAT: WHO DID IT         │ │
│                                        │ │ So what: adoption elsewhere was │ │
│ 1 Adoption        ├──●──┃────────┤ 30% │ │ 8-25%; you assume 30%.          │ │
│   analogues:   ░░░████░░  8-25%        │ │ ●──────●────●      ● you        │ │
│ 2 Churn gain      ├─┃●──────────┤ 0.4  │ │ 8%    15%  25%    30%           │ │
│ 3 AI cost / conv. ├●─────┃────┤ R$0.12 │ │ 3 examples ›   Sources (5) ›    │ │
│                                        │ │ [Use 8-25% as range] [Dismiss]  │ │
│ ⚑ 1 lever flagged                      │ └────────────────────────────────┘ │
│                                        │ Ask anything about the case…   ➤   │
└────────────────────────────────────────┴────────────────────────────────────┘
```

**What the analyst delivers.** Each delivery is a short, visual brief that
opens with a three-line *"so what for your case"*, then shows a chart, then
the sources. It takes under two minutes to read:

| Brief                            | What it shows                                                                                                   | Example question it answers                         |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| **Market scan**            | Who launched something similar, where and when, on a timeline                                                   | "Who already did this?"                             |
| **Implementation gallery** | How others built it: the flow, the limits, the channel, what they launched first, with links to public material | "What does a good version look like?"               |
| **Benchmark range**        | The PM's value plotted against what analogues achieved                                                          | "Is my 30% adoption realistic?"                     |
| **What drives the result** | Levers ranked by how much they move payback, as one chart                                                       | "Which assumption will the CFO attack?"             |
| **Options side by side**   | Two or three shapes of the bet, each with its own payback and cost                                              | "Should we pilot first?"                            |
| **Risks and rules**        | Regulation, fraud and operational risks found in the research, each with a source                               | "What can go wrong, and who has been fined for it?" |

**Easy to talk to.** The PM can chat in plain language, in English or
Portuguese, and the answers come back in the same visual form: a chart, a
card, a comparison. "What if we launched only for customers who already
send Pix weekly?" returns the new payback next to the old one, not a
paragraph. Any number in an answer is either computed by the model or
quoted from a source with its date. The chat never makes up a number.

**Proactive, not pushy.** The analyst keeps working on open questions and
weak levers, and comes back with what's new ("while you were away: two more
implementations, one of which contradicts your churn assumption"). It
proposes; it never changes the case on its own.

**Appealing, because it has to be shown.** The PM will put these screens in
front of their Head of Product and the CFO. The design standard is a good
analyst's deck, not a dashboard: one message per card, clean charts, clear
labels, numbers formatted the Brazilian way when the language is
Portuguese. What looks good in the analyst panel can go straight into the
case story (moment 4).

**Trust is visible.** Three kinds of content look different on screen, so
the PM always knows what they are reading:

- **Computed:** numbers from the model.
- **Found:** facts from the web, each with its source and date.
- **Suggested:** the AI's ideas and interpretations, waiting for the PM's
  decision.

**Where the analyst runs** (decided 2026-11-03). In the vision, the analyst
and its chat live inside the application, on the same screen as the case.
The first implementation and the 2026-12-10 demo get there in two windows:
the PM talks to the analyst in their own Claude, and its briefs and
suggestions appear in the application. Moving the analyst inside comes
later, as its own decision.

### 4. Defend: one story, three formats

The case leaves the application as one story, told the same way to
everyone, with the same numbers:

1. **The question and the ask:** what we want to do, and what it costs.
2. **Do nothing:** the baseline, and how it erodes if we don't act.
3. **How the bet pays:** from baseline to net impact, line by line.
4. **What has to be true:** the top levers, their break-even lines, payback.
5. **How sure we are:** evidence per lever; the weakest assumptions named
   openly, with what was assumed for missing inputs and the next steps that
   would firm them up.
6. **What we considered:** analogues, the options weighed, risks and their
   owners.
7. **The deal:** staged checkpoints and what we will track after approval.

| Format                   | For                                            | Why                                                            |
| ------------------------ | ---------------------------------------------- | -------------------------------------------------------------- |
| **Case page**      | CFO, Head of Product, anyone it's forwarded to | The full story with charts; opens anywhere                     |
| **Deck**           | The approval meeting, investors                | One message per slide                                          |
| **Excel workbook** | FP&A                                           | Assumptions, sources, history and the monthly P&L per scenario |

**For the tech team:** the case shows what was assumed about their work
(team, timeline, infrastructure and AI costs, technical risks), each with a
named owner. Tech signs the cost levers; they don't have to trust a number
someone else wrote for them.

### 5. Track: did it come true?

The approved case is frozen. Every month, actuals are compared with what was
promised, lever by lever, in the same P&L lines Finance already reports. When reality diverges, the application points at
the assumption that broke. Each initiative then makes the next brief better:
the company's own history becomes its strongest analogue.

## What makes it powerful

| Against                          | Why the PM switches                                                                                                                                                                        |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **A chatbot**              | The chatbot has ideas but no memory, no sources the CFO accepts, and numbers that change on every run. Here the ideas are just as rich, but the numbers are exact and every one is traced. |
| **A spreadsheet**          | The spreadsheet computes, but it doesn't challenge, bring analogues, propose options, or say which assumption is weak.                                                                     |
| **Asking FP&A**            | FP&A is trusted but slow, and the PM loses ownership. Here the PM arrives at FP&A with a case already built on FP&A's own model, reconciled to the centavo.                                |
| **FP&A planning software** | Built for the company-wide plan and owned by Finance. Here one initiative at a time, owned by the PM, on Finance's own logic.                                                              |

## Non-negotiables

1. **The AI is creative about ideas, never about numbers.** Only the model
   produces numbers.
2. **Nothing enters the case without the PM's decision.** Every AI move is
   a proposal until it is adopted, and the PM becomes its owner.
3. **No source, no fact.** Analogues and benchmarks carry their source, or
   they are shown as a hypothesis.
4. **Exploring is not changing.** Moving a lever to see what happens saves
   nothing. Keeping a value requires a reason and is added to history.
5. **The answer is never yes or no.** The application shows what has to be
   true and how confident we are. The PM decides; the CFO approves.
6. **Adapt the configuration, never the code.** Company setup writes a
   profile that the same tested engine reads. A profile is accepted only
   after it reproduces the company's own spreadsheet, and a person in
   Finance signs it.

## What it is not

- Not a company-wide planning tool. It is one initiative at a time. It
  reads the company's financial model; it doesn't replace it.
- Not a discovery course. The brief borrows Olsen's structure to ask the
  right questions, and stops there.
- Not an oracle. It never predicts whether the idea will succeed.

## Untested bets

Each needs evidence from interviews (`definitions/04-research/`):

- PMs will fill in the core brief, including the ask and the bar, if it's
  short and they can attach what they have. Test: ask what they had on hand
  the last time they built a case, and whether they knew the payback bar
  their CFO uses or found out in the meeting.
- A case built with missing inputs, honestly labeled, is still useful early
  on. Test: would a PM show a "guess-heavy" case to their Head of Product to
  decide the next step?
- PMs value analogues and options more than a finished answer. Test: show
  one analogue card and one option card, and watch what they do with them.
- CFOs trust a case more when it shows what was considered and rejected.
  Test: "What made you trust or distrust the last case you approved?"
- PMs want a proactive analyst that brings visual briefs, more than an
  assistant that answers when asked. Test: show a market-scan brief and a
  plain chat answer on the same question; ask which one they'd forward to
  their Head of Product.
- Web research is good enough to trust once it's sourced and dated. Test:
  ask PMs how they check a benchmark today before putting it in a case.
- Tech leads want to own the cost assumptions. Test with one engineering
  manager.
- CFOs will let a tool, and an AI agent, read their financial model. This is
  the gate for company setup. Test: "Would you let a tool read your FP&A
  model? Under what conditions?"
- FP&A will spend time on setup because it saves them review time later.
  Test: "How long do you spend checking a PM's case today?"
- Reconciling to their own spreadsheet is what makes Finance trust the
  application. Test: show a reconciliation report and ask what they'd still
  need to see.
