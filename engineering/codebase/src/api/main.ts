import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createClaudeRunner, NO_ANALYST } from "../agent/analyst-runner.ts";
import type { AnalystRunner } from "../agent/analyst-runner.ts";
import type { DatabaseSync } from "node:sqlite";
import { APP_NAME } from "../config/app.ts";
import { todayOnThisMachine } from "../service/clock.ts";
import { openDatabase } from "../storage/database.ts";
import { createApp } from "./app.ts";

// Starts the API: `npm run api`.
// The database path and port can be changed with environment variables,
// e.g. `DATABASE_PATH=demo.sqlite npm run api`.

export const DEFAULT_DATABASE_PATH: string = "data/cases.sqlite";
const DEFAULT_PORT: number = 3001;

const databasePath: string = process.env.DATABASE_PATH ?? DEFAULT_DATABASE_PATH;
const port: number = Number(process.env.PORT ?? DEFAULT_PORT);

mkdirSync(dirname(databasePath), { recursive: true });
const database: DatabaseSync = openDatabase(databasePath);

// The analyst (founder, 2026-12-02): the PM's own Claude Code, started in
// the background when a feature enters value sizing. ANALYST=off turns it
// off; CLAUDE_COMMAND and ANALYST_MODEL pick the command and the model.
const analyst: AnalystRunner =
  process.env.ANALYST === "off"
    ? NO_ANALYST
    : createClaudeRunner({
        claudeCommand: process.env.CLAUDE_COMMAND ?? "claude",
        nodeCommand: process.execPath,
        mcpEntry: fileURLToPath(new URL("../mcp/main.ts", import.meta.url)),
        databasePath: resolve(databasePath),
        skillPath: fileURLToPath(new URL("../../skill/initiative-case/SKILL.md", import.meta.url)),
        model: process.env.ANALYST_MODEL ?? "sonnet",
      });

createApp(database, todayOnThisMachine, analyst).listen(port, (): void => {
  console.log(`${APP_NAME} API on http://localhost:${port} (database: ${databasePath})`);
});
