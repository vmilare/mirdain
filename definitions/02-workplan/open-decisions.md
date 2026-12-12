# Open decisions

Questions that are not answered yet. Don't assume an answer. When one is
decided, remove it here and record it in `decision-log.md` (for product
decisions) or `engineering/tech_specs/decisions.md` (for technical ones), then
update `CLAUDE.md`.

| Decision | What's already settled | What's still open | Details |
|---|---|---|---|
| **Customer definition** | Working hypothesis (2026-10-19): the user is the PM, the champion is the Head of Product, and the CFO is the final approver. The idea came from a conversation with a Brazilian startup's CFO who needed this work done, partly to show the startup's VC investors that each initiative's money is well spent and what return to expect (2026-12-11) | Who pays, and what evidence (conversations with real PMs, Heads of Product and CFOs) supports all of this. Company setup (vision, 2026-11-03) adds FP&A as the likely owner of setup, which may make the CFO the buyer rather than only the approver | `definitions/03-ideation/1-target-customer.md` |
| **Target market** | Demo company: Tarumã, a fictional payment institution. Demo initiative: Pix through its in-app AI chatbot | Whether the product targets fintechs only, or only uses one for the demo | `definitions/03-ideation/demo-scenario.md` |
| **Financial model scope** | Initiatives on existing products, with incremental impact against a baseline. Structured driver chains. One monthly retention rate per group. Excel export and import | Which P&L lines, unit economics, cash and runway, Brazilian taxes, time horizon, and monthly vs other granularity | `engineering/tech_specs/plan.md`, section 4 |
| **Full feature list** | F1-F22 in the feature set. AI runs in Claude through the skill and MCP | What each skill step does in detail | `definitions/03-ideation/4-feature-set.md` |
| **Tech team's role** | In the vision, tech owns the cost levers and reads the case (2026-11-03) | Whether that is a real need, or the tech lead never sees business cases today | `definitions/01-problem-statement/product-vision.md` |
| **Hosting** | The demo runs locally on the founder's laptop. The evaluator gets the delivery report and the GitHub repository (decision log, 2026-12-11) | Where the product is hosted after the demo | PRD 07 |
| **Product name** | Decided 2026-11-12: Mírdain (decision log) | A trademark search (INPI and the Tolkien Estate's marks) before any public use, including the marketing website | `engineering/codebase/src/config/app.ts` |
| **Business model** | Company setup is self-serve, from the company's own Excel (decision log, 2026-12-11) | Pricing, payer, go-to-market | — |
| **Integrations** | Setup starts from the company's own Excel; integrations matter most for Track's monthly actuals (2026-12-11) | Which ERP, BI and data warehouse tools Brazilian scale-ups run (Omie, Conta Azul, TOTVS, SAP Business One, NetSuite, others), and which to build first. Ask in interviews | `DELIVERY_REPORT.md`, 9.7 |
| **Curated sources and evals** | Mírdain Bot should draw on sources Finance trusts (Banco Central, IBGE, ABECS, Febraban, the company's licensed research); evals compare plain Claude with Mírdain Bot (2026-12-11) | Which sources Finance actually trusts; how licensed research gets in; the eval cases and scores. Running evals calls Claude from our code at development time, which needs a technical decision against tenet 3 | `DELIVERY_REPORT.md`, 9.7 |
| **Track as a learning loop** | Track compares frozen cases with actuals (tenet 4) | Whether companies check funded initiatives afterwards today; whether a record of forecast accuracy would change how they plan; whether anonymised effects across customers are acceptable to share | `DELIVERY_REPORT.md`, 9.7 |
| **Tax reform** | — | When the engine models the 2026-2033 move from PIS/COFINS, ICMS and ISS to CBS and IBS, and how much of it a case needs | `DELIVERY_REPORT.md`, 9.7 |

Open technical questions are in `engineering/tech_specs/plan.md`, section 7.
