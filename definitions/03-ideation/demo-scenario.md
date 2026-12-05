# Demo scenario

The story the live demo tells. Everything here is **fictional**: the company,
its people, its research and its BRL figures (core principle 6). Real
companies are only references for realistic business models; see
`definitions/04-research/desk-research/demo-company-references.md` and `definitions/04-research/desk-research/pix-ai-chatbot-research.md`.

**Replaced on 2026-10-29.** The previous initiative (emergency savings as an
employee benefit) is archived in `definitions/04-research/desk-research/archived-demo-emergency-savings.md`.
See `definitions/02-workplan/decision-log.md` for why.

## Two levels: keep them apart

| Level | Who | Their customer |
|---|---|---|
| **Our product** | PM at Tarumã (user), their Head of Product (champion) | — |
| **Demo company** | Tarumã, the fictional fintech | Individuals with a digital payment account |

Tarumã's customers are not ours. In the demo, they show up only as
assumptions in the model (how many use the chatbot, how many stay).

## The company

- **Name: Tarumã** (decided 2026-10-29). Named after a Brazilian tree.
  A web search on 2026-10-29 found no Brazilian fintech with this name. Check
  the Banco Central's list of authorized institutions again before any public
  demo.
- **License: payment institution** (instituição de pagamento). It can't lend
  or take deposits. Customer balances must be kept at the Banco Central or in
  federal government bonds. Credit is only offered through a partner.
- **Today:** a digital payment account for individuals, Pix, a card, and an
  **AI chatbot in the app** that answers questions but can't make
  transactions.
- **Stage:** scale-up, funded, with a CFO, a Head of Product and several PMs.
- **Financials (2026-12-04):** about R$ 915M of net revenue a year, growing
  about 21%, losses narrowing toward EBITDA break-even, a R$ 350M Series C
  in May 2025, R$ 8.2M a month of net burn and 32 months of runway. The
  past statements are in `engineering/codebase/demo/taruma-statements.ts`.

## The initiative

**Pix through the in-app AI chatbot.** The customer types or says "send R$50
to João". The assistant drafts the Pix (recipient, key, amount) and the
customer confirms it with their usual authentication. The AI never sends a
payment on its own.

- **Version 1:** in the app only; Pix between people; a low limit per
  transaction.
- **Later scenarios:** the WhatsApp channel; paying boletos and Pix QR codes;
  scheduled payments.
- **Initiative type: defensive.** Large competitors already offer it, so this
  is about keeping customers, not about new revenue. See
  `definitions/04-research/desk-research/pix-ai-chatbot-research.md`.

## Why it makes a good demo

It is hard to defend, in exactly the ways our product helps with:

- **No direct revenue.** Pix is free for individuals, so the value is
  indirect: retention, primacy, cross-sell through partners.
- **The baseline isn't flat.** If Tarumã does nothing while competitors have
  it, retention may fall. The case compares against an eroding baseline (F13).
- **The key assumption needs two kinds of evidence.** Internal data says
  chatbot users stay longer. Contracted market research checks whether that
  claim holds outside Tarumã's own data (F22). Neither proves the feature
  *causes* it, so the defense is a break-even question plus a pilot with a
  control group (F14, F6).
- **Confidence is mixed.** Some assumptions rest on strong internal data,
  others on guesses, and the demo shows them side by side (F7).

## Baseline: what happens if we do nothing (F13)

| Metric | Notes |
|---|---|
| Active customers | |
| Monthly retention rate | One rate (decided 2026-10-29). Trend: may fall as competitors' assistants spread (a scenario) |
| Monthly chatbot users | |
| Pix sent per active customer per month | |
| Average balance per customer | Drives float income |
| Card spend per customer | Drives interchange |

## Value and cost drivers (first draft)

| Line | Driver | Notes |
|---|---|---|
| Retained float income | Customers retained × average balance × yield on balances | Balances sit at the Banco Central or in government bonds; check how much of the yield Tarumã keeps |
| Retained interchange | Customers retained × card spend × interchange rate | |
| Primacy uplift | Feature users × increase in balance and card spend | Low confidence; scenario only at first |
| Partner credit revenue | Feature users × credit uptake × revenue share | Tarumã can't lend itself; scenario only |
| Pix fees | Zero | Free for individuals; business accounts are out of scope |
| Revenue taxes | On gross revenue | Check the rules for a payment institution |
| Squad cost | Engineers, design, PM, with payroll charges | The resource being asked for |
| AI cost | Chatbot Pix conversations × cost per conversation | A new cost line, and the transaction itself earns nothing |
| Fraud and error losses | Pix value sent through the chatbot × loss rate | A Pix can't be reversed; MED only covers fraud |
| Security and compliance | One-off plus monthly | Banco Central Pix security rules |
| Market research | One-off | Already contracted; a sunk cost, so not in the initiative's P&L |

**Retention bridge:** customers retained = feature users × (retention among
feature users − baseline retention). One monthly retention rate per group.

## Evidence: internal data vs the market

Tarumã has its own data and has contracted outside research. All of it is
fictional and still to be written.

| Source | What it says (to fill in) | Evidence type |
|---|---|---|
| Internal chatbot logs | Share of messages that already ask for a Pix | Internal historical data |
| Internal retention data | Chatbot users vs non-users: monthly retention | Internal historical data, **observational** |
| Contracted survey (fictional research firm) | Share of account holders who would send a Pix by chat, and whether it would make them stay | Contracted market research (stated) |
| Contracted focus groups (fictional) | Why people would or wouldn't trust a chatbot with a payment | Contracted market research (stated) |

**The trap the demo shows:** comparing chatbot users with non-users
overstates the effect, because engaged customers both use the chatbot *and*
stay longer. The market research can confirm the direction, but it can't
prove the effect either, since people's statements aren't behavior. Only the
pilot's control group can.

## Key assumptions and confidence

| Assumption | Confidence | Evidence |
|---|---|---|
| Chatbot messages that already ask for a Pix | High | Internal chatbot logs |
| Chatbot users who adopt Pix by chat | Medium | Logs plus the contracted survey; no pilot of our own |
| Retention gain among feature users | Medium (set by the PM) | Internal data and the survey agree in direction. The tool flags it: the internal data is observational, and the survey is what people say |
| Baseline retention trend if we do nothing | Low | Competitor launches; focus groups |
| AI cost per conversation | Medium | Vendor price list × measured tokens per conversation |
| Fraud and error loss rate | Low | No history for chatbot-initiated Pix |

## What the AI proposes (Claude, via skill + MCP)

Each item arrives in the web app's suggestion inbox (F21). The PM accepts or
rejects it. The AI never produces a number.

- **Market scan (F18):** who already offers it, with sources.
- **Research reading (F22):** findings from the survey and focus-group
  reports, each linked to an assumption with a page reference, plus a flag
  wherever internal data and the market research disagree.
- **Initiative type (F19):** defensive, indirect revenue, so the retention
  template is loaded.
- **Challenges and CFO questions (F10):** "Pix is free, where's the money?"
  "Nubank, Itaú and BB already have it. Why us, why now?" "What if the bot
  pays the wrong person?" "Chatbot users already stay longer. Is that the
  feature, or are they just your most engaged customers?"
- **Risk register (F20):** an irreversible payment to the wrong person,
  social engineering through the chat, prompt injection, regulatory change.

## The moment of use (story)

1. **Trigger:** budget season (Q4). Competitors have launched. The PM asks
   Claude: "Is Pix through our chatbot a good idea, and how do I defend it?"
2. **Working backwards:** Claude follows our skill. It scans the market,
   proposes the initiative type, and loads the retention template through
   MCP. The PM imports the baseline from Excel, uploads the contracted survey
   and focus-group reports, and reviews each suggestion in the web app.
3. **Internal vs market:** the tool shows that internal data and the survey
   agree in direction, and flags that neither proves cause.
4. **Testing the idea:** pessimistic, base and optimistic scenarios. The
   break-even answers: "a retention gain of _X_ points among feature users
   pays back the squad in _N_ months."
5. **Champion review:** the Head of Product pushes on the retention
   assumption before it reaches the CFO.
6. **CFO meeting:** the CFO's usual questions are already answered in the
   summary. The discussion is about one thing: is _X_ points plausible?
7. **Decision:** staged funding. A pilot with _Y_% of chatbot users and a
   low limit per transaction, plus a **control group** of similar users who
   don't get the feature yet. Checkpoints: adoption, error rate, fraud rate
   (bps), and the retention gap between the two groups. The approved
   projection is frozen.
8. **Follow-up:** monthly actuals are compared with the frozen projection.
   The control group turns the retention assumption from "we think" into
   "we measured".

## Open questions

- [x] Write the fictional research: survey sample and results, focus-group
      findings, internal retention figures (2026-10-29, `engineering/codebase/demo/research/`).
      The survey's intent-to-use note puts adoption at 12–19%, below the
      case's 30%: a tension left on purpose for Claude to catch live.
- [ ] How much of the float yield a payment institution keeps.
- [ ] Revenue taxes (PIS/COFINS, ISS) for a payment institution.
