# Open decisions

Questions that are not answered yet. Don't assume an answer. When one is
decided, remove it here and record it in `decision-log.md` (for product
decisions) or `engineering/tech_specs/decisions.md` (for technical ones), then
update `CLAUDE.md` if it changes the briefing.

| Decision | Why it matters | Blocks | Target milestone |
|---|---|---|---|
| **Customer definition:** who uses it, who pays, and what evidence supports that (for example, conversations with real product builders and CFOs) | Every product decision starts here | Ideation layers 1-3, every PRD | M1 |
| **Demo company and industry** (telehealth is on hold for being too specific) | The demo data and model lines depend on it | Demo data, model scope | M2 |
| **Financial model scope:** which P&L lines, unit economics, cash and runway, Brazilian taxes, time horizon, and monthly vs other granularity | This is the core of the product, and the main technical risk | The first PRD, model code | M2 |
| **Full list of platform features**, and where AI is used and what for | Without it there's no scope control | Feature-set ranking | M2 |
| **Data storage for a single local user:** browser storage, or a small local server with SQLite | Shapes the architecture | Project scaffolding | M3 |
| **Decimal/money library** | Tenet 5: money is never a float | First model code | M3 |
| **Where the live demo is hosted** | It's needed to show anything | Demo | M4 |
