# Connecting Claude to the case server

The PM works from their own Claude: the **skill** (`engineering/codebase/skill/initiative-case/`)
holds the method, and the **MCP server** (`engineering/codebase/src/mcp/`) gives Claude tools to
read the case, run the model and propose suggestions. Claude never accepts
anything; that happens in the web app.

Both the MCP server and the API must use the **same database file**, so
suggestions from Claude appear in the web app's inbox.

Run every `npm` command from the `engineering/` folder.

## 1. Pick the database

| Use | Database | Commands |
|---|---|---|
| Demo | `engineering/data/demo.sqlite` | `npm run demo`, then `npm run api:demo` and `npm run web` |
| Real work | `engineering/data/cases.sqlite` | `npm run api` and `npm run web` |

## 2. Add the MCP server

Use absolute paths: Claude starts the server from its own folder, not from
this repo. Replace `/Users/you/code/mirdain` with this repo's path.

**Claude Code:**

```bash
claude mcp add cases \
  -e DATABASE_PATH=/Users/you/code/mirdain/engineering/data/demo.sqlite \
  -- node /Users/you/code/mirdain/engineering/codebase/src/mcp/main.ts
```

**Claude Desktop** (Settings → Developer → Edit config, then restart Claude):

```json
{
  "mcpServers": {
    "cases": {
      "command": "node",
      "args": ["/Users/you/code/mirdain/engineering/codebase/src/mcp/main.ts"],
      "env": { "DATABASE_PATH": "/Users/you/code/mirdain/engineering/data/demo.sqlite" }
    }
  }
}
```

The server needs Node 22.18 or newer (it runs the TypeScript files directly
and uses the built-in SQLite). Check with `node --version`.

## 3. Add the skill

- **Claude Code:** copy the folder to your personal skills:
  `cp -r codebase/skill/initiative-case ~/.claude/skills/`.
- **Claude Desktop / claude.ai:** zip the `initiative-case` folder and upload
  it in the Skills section of Settings (Capabilities).

## 4. Try it

Ask Claude: *"Is Pix through our chatbot a good idea, and how do I defend it
to the CFO?"* Claude should find the feature, call `get_journey` first, say
which step it's at and what's left, and propose only for that step (skill
v2, 2026-11-20). Open <http://localhost:5173/app>, sign in, open Features →
Pix through the chatbot: the journey opens the current step, where the
proposals wait (the brief's gaps, the lever map's ranges and links, or the
analyst cards in Ideation). Adopt or dismiss them there.

After changing the skill, add it again (step 3); after changing the server,
quit and reopen Claude Desktop so it starts the new MCP server.
