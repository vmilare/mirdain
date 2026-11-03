import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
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

createApp(database, todayOnThisMachine).listen(port, (): void => {
  console.log(`${APP_NAME} API on http://localhost:${port} (database: ${databasePath})`);
});
