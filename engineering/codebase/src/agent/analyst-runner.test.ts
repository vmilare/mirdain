import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createClaudeRunner, firstPassPrompt } from "./analyst-runner.ts";
import type { AnalystRun, AnalystRunner } from "./analyst-runner.ts";

// The analyst runner, with a stand-in for `claude`: a small script that
// prints what `claude --print --output-format json` would. The real Claude
// never runs in tests.

let folder: string;

beforeEach((): void => {
  folder = mkdtempSync(join(tmpdir(), "analyst-"));
});

afterEach((): void => {
  rmSync(folder, { recursive: true });
});

function fakeClaude(script: string): string {
  const path: string = join(folder, "claude");
  writeFileSync(path, `#!/bin/sh\n${script}\n`);
  chmodSync(path, 0o755);
  return path;
}

function runner(command: string): AnalystRunner {
  return createClaudeRunner({
    claudeCommand: command,
    nodeCommand: "node",
    mcpEntry: "mcp.ts",
    databasePath: "db.sqlite",
    skillPath: "SKILL.md",
    model: "sonnet",
    // Its own folder: never the one a running API uses.
    workDirectory: join(folder, "work"),
  });
}

async function finished(analyst: AnalystRunner, featureId: string): Promise<AnalystRun> {
  for (let attempt: number = 0; attempt < 100; attempt++) {
    const run: AnalystRun | undefined = analyst.runs(featureId)[0];
    if (run !== undefined && run.status !== "running") {
      return run;
    }
    await new Promise((resolve: (value: unknown) => void): void => {
      setTimeout(resolve, 20);
    });
  }
  throw new Error("The run never finished");
}

describe("the analyst runner", (): void => {
  it("runs Claude in the background and keeps what it said", async (): Promise<void> => {
    const analyst: AnalystRunner = runner(fakeClaude(`echo '{"result":"Drafted the goal and three costs.","session_id":"s1","is_error":false}'`));
    const started: AnalystRun = analyst.start("pix", "Pix", null);
    expect(started.status).toBe("running");
    const run: AnalystRun = await finished(analyst, "pix");
    expect(run.status).toBe("done");
    expect(run.answer).toBe("Drafted the goal and three costs.");
  });

  it("says when Claude fails", async (): Promise<void> => {
    const analyst: AnalystRunner = runner(fakeClaude(`echo "not signed in" >&2; exit 1`));
    analyst.start("pix", "Pix", null);
    const run: AnalystRun = await finished(analyst, "pix");
    expect(run.status).toBe("failed");
    expect(run.error).toMatch(/not signed in/);
  });

  it("doesn't start a second run while one is working", (): void => {
    const analyst: AnalystRunner = runner(fakeClaude("sleep 1"));
    const first: AnalystRun = analyst.start("pix", "Pix", null);
    const second: AnalystRun = analyst.start("pix", "Pix", "Find more studies");
    expect(second.id).toBe(first.id);
  });

  it("asks for the founder's flow in the first pass", (): void => {
    const prompt: string = firstPassPrompt("pix-for-seniors", "Pix for seniors");
    expect(prompt).toMatch(/propose_driver_evidence/);
    expect(prompt).toMatch(/propose_sizing_draft/);
    expect(prompt).toMatch(/suggested target/);
  });
});
