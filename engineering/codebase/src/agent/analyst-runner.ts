import { spawn } from "node:child_process";
import type { ChildProcess } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { z } from "zod";

// The analyst, started by the app (founder, 2026-12-02; decision log): when
// a feature enters value sizing, the app starts the PM's own Claude (Claude
// Code, in the background) on this machine, connected to the app's MCP
// server, to make the first pass: structure, research, evidence, a first
// draft with suggested targets. The PM's follow-up questions continue the
// same conversation. Our code makes no AI calls itself (option A, tenet 3):
// the AI is the PM's Claude, and everything it does lands as proposals.
//
// Runs live in memory: a restart of the API forgets them (the proposals
// themselves are in the database).

export type AnalystStatus = "running" | "done" | "failed";

export interface AnalystRun {
  id: number;
  featureId: string;
  // null for the first pass; the PM's question otherwise.
  question: string | null;
  status: AnalystStatus;
  startedAt: string;
  finishedAt: string | null;
  // What Claude said at the end, as text.
  answer: string | null;
  error: string | null;
}

export interface AnalystRunner {
  // False where Claude Code isn't set up: the screen says so.
  available: boolean;
  start(featureId: string, featureName: string, question: string | null): AnalystRun;
  // Company setup (founder, 2026-12-04): translate the Head of Product's
  // text into goals. Its runs are kept under GOALS_RUN_KEY.
  startGoals(): AnalystRun;
  runs(featureId: string): AnalystRun[];
}

// The key the goals runs are kept under, beside the features' ids.
export const GOALS_RUN_KEY: string = "company-goals";

// For tests, and where no Claude is set up.
export const NO_ANALYST: AnalystRunner = {
  available: false,
  start(featureId: string): AnalystRun {
    throw new Error(`No analyst can run here (feature ${featureId})`);
  },
  startGoals(): AnalystRun {
    throw new Error("No analyst can run here (company goals)");
  },
  runs(): AnalystRun[] {
    return [];
  },
};

export interface ClaudeRunnerOptions {
  // The `claude` command, e.g. "claude" or its full path.
  claudeCommand: string;
  // Node and the MCP server's entry, so Claude reaches the same database.
  nodeCommand: string;
  mcpEntry: string;
  databasePath: string;
  // The skill, appended to Claude's instructions.
  skillPath: string;
  // e.g. "sonnet".
  model: string;
  // Where the runner keeps its MCP config and runs Claude. Each runner gets
  // its own (default: one per API process), so a second API or a test
  // can't overwrite the config of the one serving the PM (founder's demo
  // database, 2026-12-02: a test did).
  workDirectory?: string | undefined;
}

// What `claude --print --output-format json` prints at the end.
interface ClaudeResult {
  result?: string | undefined;
  session_id?: string | undefined;
  is_error?: boolean | undefined;
}

const claudeResultSchema: z.ZodType<ClaudeResult> = z.object({
  result: z.string().optional(),
  session_id: z.string().optional(),
  is_error: z.boolean().optional(),
});

// The app's MCP tools and web research; nothing that touches files or runs
// commands.
const ALLOWED_TOOLS: string[] = ["mcp__cases", "WebSearch", "WebFetch"];
const BUILT_IN_TOOLS: string = "WebSearch,WebFetch";
const TIME_LIMIT_MS: number = 10 * 60 * 1000;

export function createClaudeRunner(options: ClaudeRunnerOptions): AnalystRunner {
  const workDirectory: string = options.workDirectory ?? join(tmpdir(), "mirdain-analyst", String(process.pid));
  mkdirSync(workDirectory, { recursive: true });
  const mcpConfigPath: string = join(workDirectory, "mcp.json");
  writeFileSync(
    mcpConfigPath,
    JSON.stringify({ mcpServers: { cases: { command: options.nodeCommand, args: [options.mcpEntry], env: { DATABASE_PATH: options.databasePath } } } }),
  );
  const runsByFeature: Map<string, AnalystRun[]> = new Map<string, AnalystRun[]>();
  const sessions: Map<string, string> = new Map<string, string>();
  let nextId: number = 1;

  function start(featureId: string, featureName: string, question: string | null): AnalystRun {
    const prompt: string = question === null ? firstPassPrompt(featureId, featureName) : questionPrompt(featureId, featureName, question);
    return launch(featureId, prompt, question);
  }

  // Each goals run starts fresh: the text may have changed since.
  function startGoals(): AnalystRun {
    sessions.delete(GOALS_RUN_KEY);
    return launch(GOALS_RUN_KEY, goalsPrompt(), null);
  }

  function launch(featureId: string, prompt: string, question: string | null): AnalystRun {
    const earlier: AnalystRun[] = runsByFeature.get(featureId) ?? [];
    const running: AnalystRun | undefined = earlier.find((run: AnalystRun): boolean => run.status === "running");
    if (running !== undefined) {
      return running;
    }
    const run: AnalystRun = {
      id: nextId,
      featureId: featureId,
      question: question,
      status: "running",
      startedAt: new Date().toISOString(),
      finishedAt: null,
      answer: null,
      error: null,
    };
    nextId += 1;
    runsByFeature.set(featureId, earlier.concat([run]));
    const args: string[] = [
      "--print",
      prompt,
      "--output-format",
      "json",
      "--model",
      options.model,
      "--mcp-config",
      mcpConfigPath,
      "--strict-mcp-config",
      "--tools",
      BUILT_IN_TOOLS,
      "--allowedTools",
      ALLOWED_TOOLS.join(","),
      "--permission-mode",
      "dontAsk",
      "--append-system-prompt-file",
      options.skillPath,
    ];
    const session: string | undefined = sessions.get(featureId);
    if (question !== null && session !== undefined) {
      args.push("--resume", session);
    }
    const child: ChildProcess = spawn(options.claudeCommand, args, { cwd: workDirectory, env: childEnvironment(), stdio: ["ignore", "pipe", "pipe"] });
    let output: string = "";
    let errors: string = "";
    child.stdout?.on("data", (chunk: Buffer): void => {
      output += chunk.toString();
    });
    child.stderr?.on("data", (chunk: Buffer): void => {
      errors += chunk.toString();
    });
    const timer: NodeJS.Timeout = setTimeout((): void => {
      child.kill();
    }, TIME_LIMIT_MS);
    child.on("error", (error: Error): void => {
      clearTimeout(timer);
      finish(run, null, `Claude couldn't start: ${error.message}`);
    });
    child.on("close", (code: number | null): void => {
      clearTimeout(timer);
      const parsed: ClaudeResult | null = parseResult(output);
      if (parsed?.session_id !== undefined) {
        sessions.set(featureId, parsed.session_id);
      }
      if (code === 0 && parsed !== null && parsed.is_error !== true) {
        finish(run, parsed.result ?? "", null);
      } else {
        finish(run, null, (parsed?.result ?? errors.trim()) || `Claude stopped (exit ${code ?? "killed"})`);
      }
    });
    return run;
  }

  return {
    available: true,
    start: start,
    startGoals: startGoals,
    runs(featureId: string): AnalystRun[] {
      return runsByFeature.get(featureId) ?? [];
    },
  };
}

// This process's environment without the variables that mark a Claude Code
// session, so the analyst starts as a session of its own even when the API
// was started from inside one.
function childEnvironment(): NodeJS.ProcessEnv {
  const environment: NodeJS.ProcessEnv = {};
  for (const [name, value] of Object.entries(process.env)) {
    if (name === "CLAUDECODE" || name === "CLAUDE_PID" || name === "CLAUDE_EFFORT" || name.startsWith("CLAUDE_CODE_")) {
      continue;
    }
    environment[name] = value;
  }
  return environment;
}

function finish(run: AnalystRun, answer: string | null, error: string | null): void {
  run.status = error === null ? "done" : "failed";
  run.finishedAt = new Date().toISOString();
  run.answer = answer;
  run.error = error === null ? null : error.slice(0, 2000);
}

function parseResult(output: string): ClaudeResult | null {
  try {
    const parsed: unknown = JSON.parse(output);
    const checked: z.ZodSafeParseResult<ClaudeResult> = claudeResultSchema.safeParse(parsed);
    return checked.success ? checked.data : null;
  } catch (error: unknown) {
    return null;
  }
}

// Steps 1 to 3 of the founder's flow: structure, research by proxies, a
// first draft with suggested targets.
export function firstPassPrompt(featureId: string, featureName: string): string {
  return [
    `The feature "${featureName}" (feature id: ${featureId}) has just entered value sizing in Mírdain. You are its analyst. Make the first pass now, without asking the PM anything. Be brief: the PM reads cards, not essays.`,
    "1. Read it: get_journey, get_brief, get_lever_map, get_sizing (its confirmed value drivers, their bands, the rollout if set, the costs).",
    "2. The business structure: for each confirmed driver, decide how the feature moves it: the standard frame (reach × effect) or your own factors when a step of reach or a brief risk matters.",
    "3. Research past implementations that work as proxies (studies, analogues at other companies, published results) and the brief's own data. Send at most 4 evidence cards, the strongest (propose_driver_evidence). Double-check every source: open it with WebFetch and copy the sentence that supports the finding into quote; drop anything you can't confirm. Never invent a study.",
    "4. One first draft (propose_sizing_draft): the rollout if the PM hasn't set one; a goal for every confirmed driver citing the evidence, with values (each factor's values with a one-sentence why: the source, or your reasoning if it's an assumption), the months to settle and a suggested target; and at most 4 structured costs: the team as ONE monthly line over the months it works (people × time on this feature × hours a month × cost per hour with payroll charges), customer support for the customers reached (share reached × contacts a month × cost per contact), running costs per customer, and one-offs. The PM decides which costs to keep.",
    "5. At most 4 CFO questions and risks (propose_insight), one or two sentences each.",
    "Finish with at most 3 short bullet points for the PM (under 60 words in all, no links): what you drafted, what it rests on, what to check next.",
  ].join("\n");
}

// Step 5: the PM asks for more.
export function questionPrompt(featureId: string, featureName: string, question: string): string {
  return [
    `The PM asks about the value sizing of "${featureName}" (feature id: ${featureId}):`,
    question,
    "Research as needed; open every source you cite and quote it. Send what you find through the tools (propose_driver_evidence, propose_goal, propose_cost, propose_frame, propose_insight); call get_sizing first if you need the current state. Then answer the PM in at most 3 short bullet points, no links.",
  ].join("\n");
}

// Company setup: the Head of Product's text becomes at most three goals
// the model can check, each proposed for Finance to accept.
export function goalsPrompt(): string {
  return [
    "The Head of Product has written the company's goals for the next few years in Mírdain. Translate them into goals the model can check, without asking anyone anything.",
    "1. Read get_company_goals: the text, the goals already proposed or in force, the measures and their values today.",
    "2. Propose at most 3 goals with propose_company_goal, the main aim first, skipping any already proposed or in force. Use only values the text states; for a relative aim use a ratio measure (revenueGrowth, ebitdaMargin); a limit that must always hold has no month. Quote the exact words each comes from.",
    "3. Don't propose what is too vague to check (\"be the best\"); mention it instead.",
    "Finish with at most 3 short bullet points (under 50 words in all): what you proposed, and anything you couldn't translate.",
  ].join("\n");
}
