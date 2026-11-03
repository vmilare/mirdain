# engineering/

How we build what `definitions/` says to build. This folder is the code
project: `package.json`, `package-lock.json`, `tsconfig.json`,
`vite.config.ts` and `vitest.config.ts` live here, so **every `npm` command
runs from `engineering/`**.

| Folder | What goes in |
|---|---|
| `tech_specs/` | `plan.md` (the build plan, blocks B0-B8), AI-DLC templates for new work, and the technical decision log (`decisions.md`) |
| `codebase/` | The application: `src/` (model, ledger, storage, service, API, MCP), `web/` (React app), `demo/` (fictional Tarumã data), `skill/` (the Claude skill), `docs/` (Claude setup, demo script) |
| `test/` | The test strategy. The tests themselves live next to the code they check. |
| `data/` | Local SQLite databases and the generated baseline workbook. Git-ignored: it can hold the PM's real work. |

## First time on a new machine or checkout

```bash
cd engineering
npm ci
```

`npm ci` installs the exact versions in `package-lock.json` into
`engineering/node_modules/`.

## Everyday commands

| Command | What it does |
|---|---|
| `npm test` | Vitest in watch mode (`npx vitest run` for a single run) |
| `npm run typecheck` | `tsc --noEmit`: type errors only, no output files |
| `npm run demo` | Loads Tarumã's fictional case into `data/demo.sqlite` |
| `npm run api:demo` and `npm run web` | Start the API and the web app on the demo database |
| `npm run mcp:demo` | The MCP server for Claude, on the demo database |
| `npm run learn:test` | Runs the exercises in `learnings/exercises/` |
