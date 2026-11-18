# Build and test: PRD 01 app structure

AI-DLC stage 3.6. Run once after all units, 2026-11-18. From `engineering/`.

| Check | Command | Result |
|---|---|---|
| Unit and API tests | `npm test` | 292 pass, 30 files (226 before U1 counted the engine's) |
| Types | `npm run typecheck` | Clean |
| Web build | `npm run web:build` | Builds |
| Demo data | `npm run demo` | Tarumã, 3 users, 2 products with 12 months each, Pix at "brief" |
| The app | `npm run api:demo` + `npm run web` | Checked in headless Chrome at 1280 and 390px, light and dark, English and Portuguese: no sideways scroll |

## PRD 01 "done when", one by one

| Done when (workplan, week 3) | Where it's shown |
|---|---|
| The website opens the product | `/` → "Access the product" → `/app` (PRD 07) → sign-in |
| Carla (administrator) adds a user | Company → Who has access → Add a user; API test "lets the administrator add and remove a user" |
| Ana sees no add or remove buttons | Screenshot as Ana; API test "refuses a member with 403" |
| Ana opens the digital account and sees its metrics | Products → Digital account: six tiles for October 2026 |
| Ana adds the Pix feature | Product page → Propose a feature (the demo already has it) |
| The Pix feature shows its step and the date | "Brief since Oct 27, 2026" on the product page; the journey on the feature page |
| Fills the brief | PRD 03, next |

## Known gaps

- Margin and LTV have no revenue taxes yet (U7 code summary).
- Freezing a version and creating a case are signed but don't record who
  (U2 code summary); for PRD 06.
- `start_case` (MCP) creates a case with no feature; the skill now asks for
  the feature in the web app first (U3 code summary).
