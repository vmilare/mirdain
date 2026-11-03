import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import type { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { tarumaBaseInputs } from "../model/fixtures/taruma.ts";
import { databaseWithCase, TEST_INITIATIVE_ID } from "../service/fixtures.ts";
import { createApp } from "./app.ts";

// These tests start the real server on a free port and talk to it over HTTP
// with fetch, like the web app will. Each test gets a fresh in-memory case.

let server: Server;
let baseUrl: string;

beforeEach(async (): Promise<void> => {
  const database: DatabaseSync = databaseWithCase(tarumaBaseInputs());
  server = createApp(database, (): string => "2026-11-02").listen(0);
  // listen() returns before the port is open; wait for the "listening" event.
  await new Promise<void>((resolve: () => void): void => {
    server.once("listening", resolve);
  });
  // address() can also return a string (for a Unix socket) or null.
  const address: AddressInfo | string | null = server.address();
  if (address === null || typeof address === "string") {
    throw new Error("Server isn't listening on a TCP port");
  }
  baseUrl = `http://localhost:${address.port}`;
});

afterEach((): void => {
  server.close();
});

async function send(method: string, path: string, body: unknown): Promise<Response> {
  return fetch(`${baseUrl}${path}`, {
    method: method,
    headers: { "Content-Type": "application/json" },
    // null, not undefined: our tsconfig's exactOptionalPropertyTypes is strict here.
    body: body === undefined ? null : JSON.stringify(body),
  });
}

describe("API", (): void => {
  it("serves the case with assumptions, flags and nothing missing", async (): Promise<void> => {
    const response: Response = await send("GET", `/api/initiatives/${TEST_INITIATIVE_ID}`, undefined);
    const body: unknown = await response.json();

    expect(response.status).toBe(200);
    expect(body).toMatchObject({ initiative: { id: TEST_INITIATIVE_ID }, missing: [] });
  });

  it("sends money as text, never as a JSON number", async (): Promise<void> => {
    const response: Response = await send("GET", `/api/initiatives/${TEST_INITIATIVE_ID}/results`, undefined);
    const body: unknown = await response.json();

    expect(body).toMatchObject({
      scenarios: { base: { paybackMonth: 16, rows: expect.arrayContaining([expect.objectContaining({ month: 1, squadCost: "216000" })]) } },
      breakEven: { kind: "found" },
    });
  });

  it("refuses a body with the wrong shape, naming the field", async (): Promise<void> => {
    const response: Response = await send("POST", "/api/suggestions/1/accept", { owner: "" });
    const body: unknown = await response.json();

    expect(response.status).toBe(400);
    expect(body).toMatchObject({ issues: expect.arrayContaining([expect.objectContaining({ path: "owner" })]) });
  });

  it("refuses a number sent as a JSON number instead of text", async (): Promise<void> => {
    const response: Response = await send("PUT", `/api/initiatives/${TEST_INITIATIVE_ID}/assumptions/squadMonthlyCost`, {
      change: {
        customer: "-",
        need: "-",
        values: { pessimistic: 150000, base: "150000", optimistic: "150000" },
        confidence: "high",
        owner: "Ana",
        reason: "x",
        source: "manual",
      },
      changedBy: "Ana",
    });

    expect(response.status).toBe(400);
  });

  it("answers 404 for an unknown initiative and 400 for an unknown assumption", async (): Promise<void> => {
    const unknownCase: Response = await send("GET", "/api/initiatives/nope", undefined);
    const unknownKey: Response = await send("POST", `/api/initiatives/${TEST_INITIATIVE_ID}/assumptions/nope/evidence`, {});

    expect(unknownCase.status).toBe(404);
    expect(unknownKey.status).toBe(400);
  });

  it("runs the inbox flow: propose, accept with an owner, then 409 on a second decision", async (): Promise<void> => {
    const proposed: Response = await send("POST", `/api/initiatives/${TEST_INITIATIVE_ID}/suggestions`, {
      payload: { kind: "insight", category: "cfo-question", title: "Pix is free. Where's the money?", detail: "-", sources: [] },
      proposedBy: "Claude (MCP)",
    });
    const suggestion: unknown = await proposed.json();
    expect(suggestion).toMatchObject({ id: 1, status: "pending" });

    const accepted: Response = await send("POST", "/api/suggestions/1/accept", { owner: "Ana", decidedBy: "Ana" });
    const again: Response = await send("POST", "/api/suggestions/1/reject", { decidedBy: "Ana" });

    expect(accepted.status).toBe(200);
    expect(again.status).toBe(409);
  });

  it("freezes a version and compares actuals with it", async (): Promise<void> => {
    await send("POST", `/api/initiatives/${TEST_INITIATIVE_ID}/versions`, { label: "Approved", scenario: "base" });
    await send("POST", `/api/initiatives/${TEST_INITIATIVE_ID}/actuals`, {
      entries: [{ month: 1, line: "squadCost", value: "220000" }],
      recordedBy: "Ana",
    });

    const response: Response = await send("GET", "/api/versions/1/comparison", undefined);
    const body: unknown = await response.json();

    expect(body).toEqual([
      { month: 1, line: "squadCost", projected: "216000", actual: "220000", difference: "4000", differenceShare: expect.any(String) },
    ]);
  });

  it("downloads the assumptions template and imports it back unchanged", async (): Promise<void> => {
    const template: Response = await send("GET", `/api/initiatives/${TEST_INITIATIVE_ID}/templates/assumptions.xlsx`, undefined);
    const file: ArrayBuffer = await template.arrayBuffer();

    const upload: Response = await fetch(`${baseUrl}/api/initiatives/${TEST_INITIATIVE_ID}/import/assumptions?by=Ana`, {
      method: "POST",
      headers: { "Content-Type": "application/octet-stream" },
      body: file,
    });
    const results: Response = await send("GET", `/api/initiatives/${TEST_INITIATIVE_ID}/results`, undefined);

    expect(template.headers.get("content-type")).toContain("spreadsheetml");
    expect(await upload.json()).toEqual({ imported: 18 });
    // Same values in, same model out.
    expect(await results.json()).toMatchObject({ scenarios: { base: { paybackMonth: 16 } } });
  });

  it("refuses an upload without the uploader's name", async (): Promise<void> => {
    const upload: Response = await fetch(`${baseUrl}/api/initiatives/${TEST_INITIATIVE_ID}/import/actuals`, {
      method: "POST",
      headers: { "Content-Type": "application/octet-stream" },
      body: "x",
    });

    expect(upload.status).toBe(400);
  });
});
