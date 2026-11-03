# codebase/

The application source. The full reasoning is in
`engineering/tech_specs/plan.md` (sections 1-4). This page is the map.

## Architecture

Three thin surfaces over one core. The web app and the MCP server share the
same model and the same SQLite file.

```
PM in Claude ── skill ──► MCP server ─┐   read, run, PROPOSE (never accept)
                                      ▼
PM / CFO in browser ──► web app ──► API ──► service ──► ledger + storage (SQLite)
                                                            │
                                                            ▼
                                                  model (pure functions)
```

## Folders

| Folder | What it holds |
|---|---|
| `src/config/app.ts` | `APP_NAME`, the only place the product name lives |
| `src/model/` | Pure calculations: retention bridge, scenarios, payback, break-even, freeze, actuals. `decimal.ts` wraps `decimal.js`. |
| `src/domain/` | Shared types: `Assumption`, `Evidence`, `Suggestion`, `Initiative` |
| `src/ledger/` | The retention template, confidence suggestion, mismatch flags, model inputs |
| `src/storage/` | SQLite schema, reads and writes (append-only history) |
| `src/io/` | zod schemas for outside data, plus Excel import and export |
| `src/service/` | Every operation (run, change, inbox, freeze, actuals). The API and MCP call these. |
| `src/api/` | The Express server for the web app |
| `src/mcp/` | The MCP server and its tools |
| `web/` | The React app: `src/` (screens and components), `locales/` (`en.json`, `pt-BR.json`) |
| `demo/` | Tarumã's fictional case, its research files and the loader (`npm run demo`) |
| `skill/initiative-case/` | The Claude skill: the "work backwards" method |
| `docs/` | `connect-claude.md` (setup), `demo-script.md` (the demo run) |

**The rule that keeps this simple:** `model/` imports nothing from the other
folders. Everything else may import the model.

## Tech stack

| Need | Choice | Python equivalent |
|---|---|---|
| Language | TypeScript | Python with type hints, but checked before running |
| Exact money math | `decimal.js` | `decimal.Decimal` |
| Checking outside data | `zod` | `pydantic` |
| Database | `node:sqlite` (built into Node) | `sqlite3` |
| HTTP API | `express` | Flask |
| MCP server | `@modelcontextprotocol/sdk` | `mcp` Python SDK |
| UI | React + Vite | — |
| Translations | `react-i18next` | `gettext` / Babel |
| Excel | `exceljs` | `openpyxl` |
| Tests | Vitest | pytest |

Node 22.18 or newer is required: Node runs the `.ts` files directly and
provides the built-in SQLite.
