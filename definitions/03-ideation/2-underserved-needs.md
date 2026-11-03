# 2. Underserved needs

Pyramid layer 2 (problem space). What the target customer needs that today's
options (spreadsheet, chatbot, FP&A) serve poorly. Needs describe the
customer's problem, never our solution: "defend my assumptions", not "an
assumption ledger".

## Importance vs satisfaction

For each need: how much it matters to the customer (**importance**), and how
well today's alternatives already meet it (**satisfaction**). The best
opportunities are **high importance with low satisfaction**.

Opportunity score = importance × (1 − satisfaction), both as percentages. A
need that matters 90% and is met 20% scores 0.9 × 0.8 = 72%.

**Every value below is our guess.** Replace them with what interviews show.

| ID | Need (customer's words) | Who | Importance | Satisfaction | Opportunity | Status |
|---|---|---|---|---|---|---|
| N1 | "Is my idea worth pursuing, before I ask for anything?" | PM | 90% | 20% | 72% | untested |
| N2 | "Help me defend where each number comes from." | PM | 90% | 20% | 72% | untested |
| N3 | "Show me how my initiative becomes P&L lines, correctly." | PM | 80% | 40% | 48% | untested |
| N4 | "Show what has to be true for this to work." (scenarios) | PM | 70% | 50% | 35% | untested |
| N5 | "Prove whether approved initiatives delivered." | Head of Product, CFO | 80% | 10% | 72% | untested |
| N6 | "Compare my team's initiatives the same way, so I can prioritize." | Head of Product | 80% | 20% | 64% | untested |
| N7 | "Get a risky bet funded in stages, not all or nothing." | PM, CFO | 60% | 30% | 42% | untested |
| N8 | "Guide me through discovery: who is the customer, which need, what evidence." | PM | ? | ? | ? | untested, see note |

### Notes

- **N1** came from the founder: the PM also wants to *test* the idea, not only
  defend it. That job could make the product useful more than once or twice
  a year.
- **N5 may be unwelcome to the PM.** Being measured against a promise is
  uncomfortable. It matters most to the champion and the CFO, so test it with
  them, and ask PMs how they feel about it.
- **N8** is the "guided Lean Product Playbook" idea. We don't know yet whether
  PMs feel this need, or whether templates, books and chatbots already meet
  it. Test it in interviews before building it.

## The moment of use (to fill in)

Write one concrete, real story, step by step:

1. What triggered it (budget cycle, new idea, a board request)?
2. Who built the case, with which tools, and over how many days?
3. What happened in the meeting with the CFO?
4. What was decided, and what happened afterward?

_Story:_ (pending). The demo version of this story is in `demo-scenario.md`.

## Brazil-specific angles (to verify)

These could make a local product more useful than a generic one. Check each
before relying on it.

- Revenue taxes (PIS/COFINS, ISS or ICMS) sit between gross and net revenue,
  and they depend on the tax regime (Simples, Lucro Presumido, Lucro Real).
  Product builders often forget them.
- Payroll charges (encargos) make the cost of a hire much higher than the
  salary.
- "Orçado x realizado" is a common practice and a well-known term in Brazilian
  finance teams.
- Many companies plan next year's budget in Q4, which is happening right now.
  That makes it a good time to talk to people while the pain is fresh.
