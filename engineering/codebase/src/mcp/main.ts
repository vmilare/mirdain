import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { todayOnThisMachine } from "../service/clock.ts";
import { openDatabase } from "../storage/database.ts";
import { createMcpServer } from "./server.ts";

// Starts the MCP server over stdio: Claude Desktop or Claude Code launches
// this process and talks to it through stdin/stdout (`npm run mcp`).
//
// stdout belongs to the protocol: anything printed there with console.log
// would corrupt the messages. Logs go to stderr (console.error).
//
// DATABASE_PATH must point to the same file the API uses, so suggestions
// proposed here show up in the web app's inbox.

const databasePath: string = resolve(process.env.DATABASE_PATH ?? "data/cases.sqlite");
mkdirSync(dirname(databasePath), { recursive: true });
const database: DatabaseSync = openDatabase(databasePath);
const server: McpServer = createMcpServer(database, todayOnThisMachine);

await server.connect(new StdioServerTransport());
console.error(`Case MCP server running on stdio (database: ${databasePath})`);
