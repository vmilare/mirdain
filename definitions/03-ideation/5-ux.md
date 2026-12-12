# 5. User experience

Pyramid layer 5 (solution space): how the features look and feel to the PM.
Lean Product Process step 5 (create the MVP prototype) happens here, and step
6 (test it with customers) uses `definitions/04-research/`.

## The PM's step-by-step flow (agreed 2026-10-19)

| Step | Screen | What the PM does | Features |
|---|---|---|---|
| 0 | **The question** (in Claude) | Asks "Is X a good idea, and how do I defend it?" Claude works backwards with our skill and MCP tools; every suggestion goes to the inbox (added 2026-10-29) | F10, F12, F18, F19, F20, F21 |
| 1 | **The ask** | Names the initiative, the existing product it changes (with its baseline), and the resources needed (e.g., 1 squad for 2 quarters) | F1, F13, F16 |
| 2 | **Ground it** | Lite pyramid: which customer, which need, which value proposition, each with evidence | F7 |
| 3 | **Business pillars → assumptions** | Pricing, market size, channels and GTM, costs. Each becomes an assumption with value, source, owner, confidence and evidence | F2, F7 |
| 4 | **P&L impact** | Monthly projection, scenarios (pessimistic / base / optimistic), payback | F1, F3 |
| 3-4 | **Lever map** (added 2026-11-03) | Sees the few assumptions that drive the result as levers, drags them to explore, keeps values with a reason, reacts to Claude's pins | F23, F24, F15 |
| 5 | **Case story** | The same seven-beat story as a case page, a deck and an Excel workbook: the ask, the result, what has to be true, the weakest assumptions, staged-funding checkpoints (was the one-page CFO summary) | F6, F25 |
| 6 | **Freeze and track** | The approved version is frozen; monthly actuals are compared against it | F4, F5 |

The first prototype mocks steps 1–5 in full. Step 6 is a single static screen.

## Key screen: the assumption card (step 3)

The screen that shows our value proposition most clearly.

```
┌──────────────────────────────────────────────────────────────┐
│ Churn reduction among feature users           0.4 pts / mo   │
│──────────────────────────────────────────────────────────────│
│ Customer   Active customers who use the in-app chatbot       │
│ Need       Send a Pix without hunting through menus          │
│ Evidence   ● Guess  ○ Benchmark  ○ Interviews  ○ Behavior    │
│            "Competitors launched it, so it must help"        │
│ Owner      Ana (PM)              Updated 2026-10-29          │
│ Confidence [ Medium ▾ ]                                      │
│                                                              │
│ ⚠ Confidence is Medium, but the evidence is a guess.         │
│   Suggested: Low. Break-even needs 0.3 pts; a pilot with a   │
│   control group would raise it.                              │
│                                                              │
│ Scenarios   Pessimistic 0.1   Base 0.4   Optimistic 0.8      │
│ History     3 changes  ›                                     │
└──────────────────────────────────────────────────────────────┘
```

## Key screen: the lever map (added 2026-11-03)

From the vision in `definitions/01-problem-statement/product-vision.md`. It
joins steps 3 and 4: the assumptions and the P&L on one screen. The
assumption card above opens when the PM clicks a lever. Features F23, F24.

```
┌─ Pix in the chatbot · Draft (not frozen) ─────────────────────────────────┐
│ Net impact, 36 months   R$ 4.1 M      Payback  month 19   [Base ▾]        │
│ ▁▂▃▅▆▇█ cumulative impact, moves as levers move                          │
│───────────────────────────────────────────────────────────────────────────│
│ LEVERS, ranked by impact                                                  │
│                                                                           │
│ 1 Churn reduction, feature users          ● Low · Guess · Ana             │
│   0.0 ├──P────┃────●B───────O──────┤ 1.0 pts/mo                          │
│              0.3 break-even                                               │
│   ✦ Claude: "Benchmarks point to 0.1-0.3. Observational data overstates   │
│     the effect." [See in inbox]                     ⚑ Flag as wrong       │
│                                                                           │
│ 2 Pix adoption among chatbot users        ● Medium · Survey · Ana         │
│   0% ├────P───●B──────O─────────────┤ 60%                                 │
│                                                                           │
│ 3 AI cost per conversation                ● High · Vendor quote · Tech lead│
│   R$0 ├─O──●B──P──────────────────┤ R$0.50          (cost: right = worse) │
│                                                                           │
│ [Keep these values…]   [Reset to saved]                                   │
└───────────────────────────────────────────────────────────────────────────┘
```

- The handle (●) is the live value; P, B and O are the scenario marks; the
  thick bar (┃) is the break-even line, where the case stops paying back in
  the target months.
- Dragging changes the chart above at once and saves nothing. "Keep these
  values…" asks for a reason per changed lever, then adds each change to its
  assumption's history.
- Confidence colors are never the only signal: the word (Low, Medium, High)
  is always printed next to the dot.

## Prototype plan

- **Data:** the fictional fintech's Pix-through-the-chatbot case from
  `demo-scenario.md`. All names and BRL figures are made up.
- **Fidelity:** wireframe style (grayscale, plain layout), so testers comment
  on the flow and the value, not the colors.
- **Test with:** 3–5 PMs and 1–2 CFOs from the founder's network, using
  `definitions/04-research/customer-research/interview-guide.md`. The prototype comes out only in the second
  half of each conversation, after the questions about their past behavior.

## Inputs and outputs (founder sketch, 2026-10-29)

Source: `definitions/04-research/desk-research/sketches/2026-10-29-inputs-outputs.png`. Decisions from it
are in `definitions/02-workplan/decision-log.md`.

**Inputs the PM brings**

| Input | Where it lands |
|---|---|
| Product description (text first; Figma and other formats later, need AI) | Step 1 |
| The existing product's baseline metrics (Excel import) | Step 1, F13, F16 |
| The ask: team, time, cost | Step 1, F1 |
| Consumer data and research (incl. satisfaction) | Step 2, as evidence behind adoption, churn and price assumptions (F7) |
| Business pillars: pricing, market, channels, costs | Step 3, F2, F17 |
| Financial constraints, goals, timeline, the manager's goals | Step 4, F14 |
| Company context: product, sector, size | Setup; picks benchmarks and tax lines |
| Monthly actuals (later) | Step 6, F5, F16 |

**Outputs the PM gets**

| Output (sketch) | Feature |
|---|---|
| Potential market for the idea | F17 (structured chain, not a generated number) |
| How much more value or satisfaction users get | F7 evidence feeding F17 drivers; not a separate estimate |
| Growth assumptions | F17, F2 |
| Flexible: the PM edits inputs at every step | F2 |
| Up-to-date data from trusted sources | Benchmark library for the demo; AI data search later |
| Financial KPIs, exported to Excel | F1, F16 |
| Reports | F9 |
| Clear goals to track success | F4, F5, F6 |
| Web app and Claude | Web app + MCP (below) |
| New or existing product | Existing first (F13); new products later |
| Risk map of the assumptions | F15 |
| Scenarios to test viability | F3 |

## Interfaces: web app + MCP server (decided 2026-10-21)

**Decision:** both, on the same model and storage. The web app is the main
surface for reviewing, defending to the CFO and tracking. The MCP server lets
the PM work from their AI assistant, and its write tools only *propose*
assumptions. See `definitions/02-workplan/decision-log.md`. The notes below are the discussion that led
here. They still list the risks to manage.

**Decided 2026-10-29:** MCP is in the demo, together with a Claude skill. All
AI reasoning runs in the user's Claude; our code makes no AI API calls (see
`definitions/02-workplan/decision-log.md`).

**Customer evidence:** none yet. The interview questions at the end of this
section test it.

### Original idea: MCP as the main interface

**The idea (founder):** PMs mainly use the product through an MCP server.
They work in the AI assistant they already use (Claude, ChatGPT, etc.), and
the assistant calls our tools to build the case, edit assumptions, run
scenarios and compare actuals.

**Why it's attractive:**

- It meets PMs where they already draft business cases: in a chatbot.
- It fixes the chatbot's main weakness (`3-value-proposition.md`). The
  assistant talks, but every number comes from our deterministic model
  through tool calls. That fits core principle 1.
- Positioning: "your AI assistant, with numbers the CFO can audit". That's a
  sharp answer to "why not a spreadsheet plus a chatbot?"
- Learning value: the official MCP SDK is in TypeScript.

**Concerns (Claude):**

1. **The CFO is the audience, not the PM.** The case has to be defended
   (step 5) and tracked (step 6) by someone who won't open the PM's chat.
   The frozen version, the CFO summary and projected vs actual need a
   surface the CFO can see and share. MCP can't be the *only* interface.
2. **"AI suggests, humans decide" gets harder.** If the assistant is the
   interface, it writes to the model through tools. The tools must only
   *propose* assumptions, and a human must accept each one and become its
   owner (core principle 3). This means designing the AI features now,
   which CLAUDE.md says to postpone.
3. **Reviewing structured data in chat is weak.** Thirty assumption cards
   with evidence, confidence and history, a monthly P&L, three scenarios
   side by side: chat is poor at scanning and editing these. (MCP Apps,
   which render UI inside the chat, could help, but that adds scope.)
4. **Access and setup are unknown.** A local MCP server needs a JSON
   config, which non-developer PMs won't edit. A remote one needs hosting
   and login, and we said single user, no login. Many companies also
   restrict which AI tools can connect to internal data.
5. **Demo risk.** A live demo that depends on an LLM is not reproducible,
   and the deadline (2026-12-31) leaves no room for two interfaces.

**Claude's recommendation:** keep the web app as the main surface for the
demo. Build the model and storage so they don't depend on any interface.
Then an MCP server becomes a thin layer on top, added after the core loop
(F1–F5) works if interviews support it. Treat "MCP-first" as a hypothesis
to test, not a decision.

**What would test it (add to interviews):**

- The last time you built a business case, which tools did you open, and
  in what order? (behavior)
- Which AI assistants does your company allow? Can they connect to
  internal tools or data?
- (CFO) If a PM sent you a case built in a chat, what would you need to
  see before trusting it?

## To fill in later

- [ ] What the PM sees first when opening the app.
- [ ] Feedback from each prototype test, and what changed because of it.
