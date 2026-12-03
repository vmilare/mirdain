import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import type { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { tarumaBaseInputs } from "../model/fixtures/taruma.ts";
import { databaseWithCase, TEST_INITIATIVE_ID } from "../service/fixtures.ts";
import { insertUser } from "../storage/users.ts";
import { createApp } from "./app.ts";

// These tests start the real server on a free port and talk to it over HTTP
// with fetch, like the web app will. Each test gets a fresh in-memory case,
// with Carla (finance) and Ana (pm) as its users.

const ANA: string = "ana-souza";
const CARLA: string = "carla-mendes";
const RAFAEL: string = "rafael-costa";

let server: Server;
let baseUrl: string;

beforeEach(async (): Promise<void> => {
  const database: DatabaseSync = databaseWithCase(tarumaBaseInputs());
  insertUser(database, { id: RAFAEL, name: "Rafael Costa", role: "head-of-product", addedOn: "2026-10-20", addedBy: "Rafael Costa" });
  insertUser(database, { id: CARLA, name: "Carla Mendes", role: "finance", addedOn: "2026-10-20", addedBy: "Rafael Costa" });
  insertUser(database, { id: ANA, name: "Ana Souza", role: "pm", addedOn: "2026-10-20", addedBy: "Rafael Costa" });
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

// Sends a request signed by a user, or by nobody (null).
async function sendAs(userId: string | null, method: string, path: string, body: unknown): Promise<Response> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (userId !== null) {
    headers["X-User-Id"] = userId;
  }
  return fetch(`${baseUrl}${path}`, {
    method: method,
    headers: headers,
    // null, not undefined: our tsconfig's exactOptionalPropertyTypes is strict here.
    body: body === undefined ? null : JSON.stringify(body),
  });
}

// Most tests act as Ana, the PM.
async function send(method: string, path: string, body: unknown): Promise<Response> {
  return sendAs(ANA, method, path, body);
}

const SQUAD_COST_CHANGE: unknown = {
  change: {
    customer: "-",
    need: "-",
    values: { pessimistic: "150000", base: "150000", optimistic: "150000" },
    confidence: "high",
    owner: "Bruno (Data)",
    reason: "Security review",
    source: "manual",
  },
};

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
    });
    const suggestion: unknown = await proposed.json();
    expect(suggestion).toMatchObject({ id: 1, status: "pending", proposedBy: "Ana Souza" });

    const accepted: Response = await send("POST", "/api/suggestions/1/accept", { owner: "Bruno (Data)" });
    const again: Response = await send("POST", "/api/suggestions/1/reject", {});

    expect(accepted.status).toBe(200);
    expect(await accepted.json()).toMatchObject({ status: "accepted", decidedBy: "Ana Souza" });
    expect(again.status).toBe(409);
  });

  it("freezes a version and compares actuals with it", async (): Promise<void> => {
    await send("POST", `/api/initiatives/${TEST_INITIATIVE_ID}/versions`, { label: "Approved", scenario: "base" });
    await send("POST", `/api/initiatives/${TEST_INITIATIVE_ID}/actuals`, {
      entries: [{ month: 1, line: "squadCost", value: "220000" }],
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

    const upload: Response = await fetch(`${baseUrl}/api/initiatives/${TEST_INITIATIVE_ID}/import/assumptions`, {
      method: "POST",
      headers: { "Content-Type": "application/octet-stream", "X-User-Id": ANA },
      body: file,
    });
    const results: Response = await send("GET", `/api/initiatives/${TEST_INITIATIVE_ID}/results`, undefined);

    expect(template.headers.get("content-type")).toContain("spreadsheetml");
    expect(await upload.json()).toEqual({ imported: 18 });
    // Same values in, same model out.
    expect(await results.json()).toMatchObject({ scenarios: { base: { paybackMonth: 16 } } });
  });

  it("refuses an upload from nobody", async (): Promise<void> => {
    const upload: Response = await fetch(`${baseUrl}/api/initiatives/${TEST_INITIATIVE_ID}/import/actuals`, {
      method: "POST",
      headers: { "Content-Type": "application/octet-stream" },
      body: "x",
    });

    expect(upload.status).toBe(401);
  });
});

describe("signed changes (PRD 01, R8)", (): void => {
  it("signs a change with the signed-in user's name", async (): Promise<void> => {
    await send("PUT", `/api/initiatives/${TEST_INITIATIVE_ID}/assumptions/squadMonthlyCost`, SQUAD_COST_CHANGE);
    const response: Response = await send("GET", `/api/initiatives/${TEST_INITIATIVE_ID}`, undefined);

    expect(await response.json()).toMatchObject({
      assumptions: expect.arrayContaining([
        expect.objectContaining({
          assumption: expect.objectContaining({
            key: "squadMonthlyCost",
            current: expect.objectContaining({ changedBy: "Ana Souza", owner: "Bruno (Data)" }),
          }),
        }),
      ]),
    });
  });

  it("refuses a change from nobody, from an unknown id, or from a removed user, and saves nothing", async (): Promise<void> => {
    await sendAs(RAFAEL, "DELETE", `/api/users/${ANA}`, undefined);
    const fromNobody: Response = await sendAs(null, "PUT", `/api/initiatives/${TEST_INITIATIVE_ID}/assumptions/squadMonthlyCost`, SQUAD_COST_CHANGE);
    const fromStranger: Response = await sendAs("mallory", "POST", `/api/initiatives/${TEST_INITIATIVE_ID}/versions`, { label: "x", scenario: "base" });
    const fromRemoved: Response = await send("POST", `/api/initiatives/${TEST_INITIATIVE_ID}/versions`, { label: "x", scenario: "base" });
    const versions: Response = await send("GET", `/api/initiatives/${TEST_INITIATIVE_ID}/versions`, undefined);

    expect([fromNobody.status, fromStranger.status, fromRemoved.status]).toEqual([401, 401, 401]);
    expect(await versions.json()).toEqual([]);
  });

  it("lets anyone read without signing in", async (): Promise<void> => {
    const response: Response = await sendAs(null, "GET", `/api/initiatives/${TEST_INITIATIVE_ID}/results`, undefined);

    expect(response.status).toBe(200);
  });
});

describe("access management (PRD 01, R15)", (): void => {
  it("lists who can sign in, without signing in", async (): Promise<void> => {
    const response: Response = await sendAs(null, "GET", "/api/users", undefined);

    expect(await response.json()).toMatchObject([
      { name: "Rafael Costa", role: "head-of-product" },
      { name: "Carla Mendes", role: "finance" },
      { name: "Ana Souza", role: "pm" },
    ]);
  });

  it("lets the Head of Product add and remove a user", async (): Promise<void> => {
    const added: Response = await sendAs(RAFAEL, "POST", "/api/users", { name: "Bruno Lima", role: "pm" });
    const removed: Response = await sendAs(RAFAEL, "DELETE", "/api/users/bruno-lima", undefined);

    expect(added.status).toBe(201);
    expect(await added.json()).toMatchObject({ id: "bruno-lima", addedBy: "Rafael Costa" });
    expect(removed.status).toBe(200);
    expect(await removed.json()).toMatchObject({ removedOn: "2026-11-02", removedBy: "Rafael Costa" });
  });

  it("refuses a PM and Finance with 403", async (): Promise<void> => {
    const byAna: Response = await send("POST", "/api/users", { name: "Bruno Lima", role: "pm" });
    const byCarla: Response = await sendAs(CARLA, "DELETE", `/api/users/${ANA}`, undefined);

    expect([byAna.status, byCarla.status]).toEqual([403, 403]);
  });

  it("never removes the last Head of Product", async (): Promise<void> => {
    const response: Response = await sendAs(RAFAEL, "DELETE", `/api/users/${RAFAEL}`, undefined);

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ error: expect.stringContaining("only Head of Product") });
  });
});

describe("Finance only reads (decision log, 2026-11-18)", (): void => {
  it("refuses every change from Finance, and still lets it read", async (): Promise<void> => {
    const product: Response = await sendAs(CARLA, "POST", "/api/products", { name: "Cards", description: "" });
    const assumption: Response = await sendAs(CARLA, "PUT", `/api/initiatives/${TEST_INITIATIVE_ID}/assumptions/squadMonthlyCost`, SQUAD_COST_CHANGE);
    const read: Response = await sendAs(CARLA, "GET", `/api/initiatives/${TEST_INITIATIVE_ID}/results`, undefined);

    expect([product.status, assumption.status, read.status]).toEqual([403, 403, 200]);
    expect(await product.json()).toMatchObject({ error: expect.stringContaining("Finance reads") });
  });
});

describe("company, products and features (PRD 01, R2 to R4)", (): void => {
  it("adds a product and a feature with its case, and lists both", async (): Promise<void> => {
    const product: Response = await send("POST", "/api/products", { name: "Digital account", description: "PF" });
    const feature: Response = await send("POST", "/api/products/digital-account/features", {
      name: "Pix through the chatbot",
      description: "",
      question: "Is it a good idea?",
    });
    const portfolio: Response = await sendAs(null, "GET", "/api/portfolio", undefined);
    const caseView: Response = await send("GET", "/api/initiatives/pix-through-the-chatbot", undefined);

    expect([product.status, feature.status, caseView.status]).toEqual([201, 201, 200]);
    expect(await feature.json()).toMatchObject({
      feature: { id: "pix-through-the-chatbot", createdBy: "Ana Souza" },
      product: { id: "digital-account" },
    });
    expect(await portfolio.json()).toMatchObject({
      company: null,
      products: [{ product: { name: "Digital account" }, features: [{ feature: { name: "Pix through the chatbot" }, status: { step: "brief" } }] }],
    });
  });

  it("renames a product and reads a feature", async (): Promise<void> => {
    await send("POST", "/api/products", { name: "Digital account", description: "" });
    await send("POST", "/api/products/digital-account/features", { name: "Pix", description: "", question: "Why?" });
    const renamed: Response = await send("PATCH", "/api/products/digital-account", { name: "Conta digital", description: "PF" });
    const feature: Response = await sendAs(null, "GET", "/api/features/pix", undefined);

    expect(await renamed.json()).toMatchObject({ id: "digital-account", name: "Conta digital" });
    expect(await feature.json()).toMatchObject({ product: { name: "Conta digital" } });
  });

  it("refuses changes from nobody, a feature without a question, and unknown ids", async (): Promise<void> => {
    const fromNobody: Response = await sendAs(null, "POST", "/api/products", { name: "X", description: "" });
    await send("POST", "/api/products", { name: "Digital account", description: "" });
    const noQuestion: Response = await send("POST", "/api/products/digital-account/features", { name: "Pix", description: "" });
    const unknownProduct: Response = await send("GET", "/api/products/nope", undefined);
    const unknownFeature: Response = await send("GET", "/api/features/nope", undefined);

    expect([fromNobody.status, noQuestion.status, unknownProduct.status, unknownFeature.status]).toEqual([401, 400, 404, 404]);
  });
});

describe("implementation status (PRD 01, R16)", (): void => {
  it("starts a feature at its brief, signed, and refuses moves by nobody, backwards, or to no earlier step", async (): Promise<void> => {
    await send("POST", "/api/products", { name: "Digital account", description: "" });
    await send("POST", "/api/products/digital-account/features", { name: "Pix", description: "", question: "Why?" });
    const feature: Response = await sendAs(null, "GET", "/api/features/pix", undefined);
    const fromNobody: Response = await sendAs(null, "POST", "/api/features/pix/status", { direction: "next" });
    const previous: Response = await send("POST", "/api/features/pix/status", { direction: "previous" });
    // Nothing comes before the brief; "idea" is no longer a step (decision log, 2026-11-30).
    const beforeBrief: Response = await send("POST", "/api/features/pix/reopen", { step: "brief", reason: "Again" });
    const oldStep: Response = await send("POST", "/api/features/pix/reopen", { step: "idea", reason: "Again" });

    expect(await feature.json()).toMatchObject({ status: { current: { step: "brief", changedBy: "Ana Souza", reason: null }, history: [] } });
    expect([fromNobody.status, previous.status, beforeBrief.status, oldStep.status]).toEqual([401, 400, 409, 400]);
  });

  it("lists the decisions of each step", async (): Promise<void> => {
    await send("POST", "/api/products", { name: "Digital account", description: "" });
    await send("POST", "/api/products/digital-account/features", { name: "Pix", description: "", question: "Why?" });
    await send("PUT", "/api/features/pix/brief/customer", { text: "Chatbot users" });
    const decisions: Response = await sendAs(null, "GET", "/api/features/pix/decisions", undefined);

    expect(await decisions.json()).toMatchObject([
      { step: "brief", decidedBy: "Ana Souza", decision: { kind: "proposed", name: "Pix" } },
      { step: "brief", decidedBy: "Ana Souza", decision: { kind: "answer", question: "customer", text: "Chatbot users", earlierVersions: 0 } },
    ]);
  });

  it("says what blocks the current step, and won't move past an unfinished brief (decision log, 2026-11-20)", async (): Promise<void> => {
    await send("POST", "/api/products", { name: "Digital account", description: "" });
    await send("POST", "/api/products/digital-account/features", { name: "Pix", description: "", question: "Why?" });
    const check: Response = await sendAs(null, "GET", "/api/features/pix/step", undefined);
    const skipped: Response = await send("POST", "/api/features/pix/status", { direction: "next" });
    const feature: Response = await sendAs(null, "GET", "/api/features/pix", undefined);

    expect(await check.json()).toMatchObject({ step: "brief", blockers: expect.arrayContaining([{ kind: "brief-check", topic: "customer" }]) });
    expect(skipped.status).toBe(409);
    expect(await feature.json()).toMatchObject({ status: { current: { step: "brief" } } });
  });
});

describe("the brief (PRD 03)", (): void => {
  it("saves an answer signed by the user, keeps the old one, and refuses nobody and unknown questions", async (): Promise<void> => {
    await send("POST", "/api/products", { name: "Digital account", description: "" });
    await send("POST", "/api/products/digital-account/features", { name: "Pix", description: "", question: "Why?" });
    await send("PUT", "/api/features/pix/brief/need", { text: "Six taps" });
    const saved: Response = await sendAs(RAFAEL, "PUT", "/api/features/pix/brief/need", { text: "Six taps through menus" });
    const read: Response = await sendAs(null, "GET", "/api/features/pix/brief", undefined);
    const fromNobody: Response = await sendAs(null, "PUT", "/api/features/pix/brief/need", { text: "x" });
    const unknownQuestion: Response = await send("PUT", "/api/features/pix/brief/budget", { text: "x" });
    const noText: Response = await send("PUT", "/api/features/pix/brief/need", {});
    const unknownFeature: Response = await send("GET", "/api/features/nope/brief", undefined);

    expect(saved.status).toBe(200);
    expect(await read.json()).toMatchObject({
      featureId: "pix",
      answers: {
        need: { current: { text: "Six taps through menus", changedBy: "Rafael Costa" }, history: [{ text: "Six taps", changedBy: "Ana Souza" }] },
        ask: { current: null, history: [] },
      },
    });
    expect([fromNobody.status, unknownQuestion.status, noText.status, unknownFeature.status]).toEqual([401, 400, 400, 404]);
  });
});

describe("value drivers the PM adds (decision log, 2026-11-30)", (): void => {
  it("refuses Finance, nobody, an unknown metric and a direction that isn't up or down", async (): Promise<void> => {
    await send("POST", "/api/products", { name: "Digital account", description: "" });
    await send("POST", "/api/products/digital-account/features", { name: "Pix", description: "", question: "Why?" });
    const fromCarla: Response = await sendAs(CARLA, "POST", "/api/features/pix/drivers", { lever: "monthlyRetention", direction: "up", why: "x" });
    const fromNobody: Response = await sendAs(null, "POST", "/api/features/pix/drivers", { lever: "monthlyRetention", direction: "up", why: "x" });
    const unknown: Response = await send("POST", "/api/features/pix/drivers", { lever: "happiness", direction: "up", why: "x" });
    const sideways: Response = await send("POST", "/api/features/pix/drivers", { lever: "monthlyRetention", direction: "sideways", why: "x" });

    expect([fromCarla.status, fromNobody.status, unknown.status, sideways.status]).toEqual([403, 401, 400, 400]);
  });
});

describe("the value drivers' time frame (decision log, 2026-12-02)", (): void => {
  it("reads 6, 12, 24 or 36 months, 36 by default, and refuses any other", async (): Promise<void> => {
    await send("POST", "/api/products", { name: "Digital account", description: "" });
    await send("POST", "/api/products/digital-account/features", { name: "Pix", description: "", question: "Why?" });
    const plain: Response = await send("GET", "/api/features/pix/levers", undefined);
    const year: Response = await send("GET", "/api/features/pix/levers?months=12", undefined);
    const seven: Response = await send("GET", "/api/features/pix/levers?months=7", undefined);
    const words: Response = await send("GET", "/api/features/pix/levers?months=lots", undefined);

    expect(await plain.json()).toMatchObject({ horizonMonths: 36 });
    expect(await year.json()).toMatchObject({ horizonMonths: 12 });
    expect([seven.status, words.status]).toEqual([400, 400]);
  });
});

describe("a range the PM sets (decision log, 2026-12-02)", (): void => {
  it("refuses Finance, nobody, an unknown metric and words for numbers", async (): Promise<void> => {
    await send("POST", "/api/products", { name: "Digital account", description: "" });
    await send("POST", "/api/products/digital-account/features", { name: "Pix", description: "", question: "Why?" });
    const range: { low: string; high: string; why: string } = { low: "0.006", high: "0.008", why: "Card schedule" };
    const fromCarla: Response = await sendAs(CARLA, "PUT", "/api/features/pix/ranges/interchangeRate", range);
    const fromNobody: Response = await sendAs(null, "PUT", "/api/features/pix/ranges/interchangeRate", range);
    const unknown: Response = await send("PUT", "/api/features/pix/ranges/happiness", range);
    const words: Response = await send("PUT", "/api/features/pix/ranges/interchangeRate", { low: "low", high: "0.008", why: "Card schedule" });

    expect([fromCarla.status, fromNobody.status, unknown.status, words.status]).toEqual([403, 401, 400, 400]);
  });
});

describe("risks the PM adds (decision log, 2026-11-30)", (): void => {
  it("adds a risk signed by the PM, and refuses Finance, nobody and an empty why", async (): Promise<void> => {
    await send("POST", "/api/products", { name: "Digital account", description: "" });
    await send("POST", "/api/products/digital-account/features", { name: "Pix", description: "", question: "Why?" });
    const added: Response = await send("POST", "/api/features/pix/risks", { title: "Trust in chat", why: "Survey only reached under-40s" });
    const fromCarla: Response = await sendAs(CARLA, "POST", "/api/features/pix/risks", { title: "Fraud", why: "Rules" });
    const fromNobody: Response = await sendAs(null, "POST", "/api/features/pix/risks", { title: "Fraud", why: "Rules" });
    const noWhy: Response = await send("POST", "/api/features/pix/risks", { title: "Fraud", why: "" });

    expect(await added.json()).toMatchObject({ items: expect.arrayContaining([expect.objectContaining({ kind: "gap", acceptedBy: "Ana Souza" })]) });
    expect([fromCarla.status, fromNobody.status, noWhy.status]).toEqual([403, 401, 400]);
  });
});

describe("what the feature aims to improve (decision log, 2026-11-30)", (): void => {
  it("saves the PM's metrics in order, and refuses Finance, nobody, unknown metrics and more than three", async (): Promise<void> => {
    await send("POST", "/api/products", { name: "Digital account", description: "" });
    await send("POST", "/api/products/digital-account/features", { name: "Pix", description: "", question: "Why?" });
    const saved: Response = await send("PUT", "/api/features/pix/targets", { metrics: ["churnedUsers", "nps"] });
    const fromCarla: Response = await sendAs(CARLA, "PUT", "/api/features/pix/targets", { metrics: ["ltv"] });
    const fromNobody: Response = await sendAs(null, "PUT", "/api/features/pix/targets", { metrics: ["ltv"] });
    const unknown: Response = await send("PUT", "/api/features/pix/targets", { metrics: ["happiness"] });
    const tooMany: Response = await send("PUT", "/api/features/pix/targets", { metrics: ["nps", "ltv", "cac", "newUsers"] });

    expect(await saved.json()).toMatchObject({ targets: { current: { metrics: ["churnedUsers", "nps"], changedBy: "Ana Souza" } } });
    expect([fromCarla.status, fromNobody.status, unknown.status, tooMany.status]).toEqual([403, 401, 400, 400]);
  });
});

describe("the bar (PRD 03, R10, as revised on 2026-11-18)", (): void => {
  it("is set by the Head of Product, not by a PM or Finance, and a feature's case follows it", async (): Promise<void> => {
    await send("POST", "/api/products", { name: "Digital account", description: "" });
    await send("POST", "/api/products/digital-account/features", { name: "Pix", description: "", question: "Why?" });
    const fromAna: Response = await send("PUT", "/api/company/bar", { paybackMonths: 12 });
    const fromCarla: Response = await sendAs(CARLA, "PUT", "/api/company/bar", { paybackMonths: 12 });
    const fromRafael: Response = await sendAs(RAFAEL, "PUT", "/api/company/bar", { paybackMonths: 12 });
    const read: Response = await sendAs(null, "GET", "/api/features/pix/bar", undefined);

    expect([fromAna.status, fromCarla.status, fromRafael.status]).toEqual([403, 403, 200]);
    expect(await read.json()).toEqual({
      inForce: { paybackMonths: 12, source: "company", setBy: "Rafael Costa", setOn: "2026-11-02" },
      company: { paybackMonths: 12, setBy: "Rafael Costa", setOn: "2026-11-02" },
      estimate: null,
    });
  });
});

describe("attachments (PRD 03, R4)", (): void => {
  const PNG: Uint8Array<ArrayBuffer> = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);

  // Uint8Array<ArrayBuffer>, not plain Uint8Array: fetch only sends bytes
  // that sit on an ordinary ArrayBuffer (not a SharedArrayBuffer).
  async function upload(userId: string | null, query: string, body: Uint8Array<ArrayBuffer>): Promise<Response> {
    const headers: Record<string, string> = { "Content-Type": "application/octet-stream" };
    if (userId !== null) {
      headers["X-User-Id"] = userId;
    }
    return fetch(`${baseUrl}/api/features/pix/attachments?${query}`, { method: "POST", headers: headers, body: body });
  }

  it("takes a screen, lists it, and gives back the same bytes with their type", async (): Promise<void> => {
    await send("POST", "/api/products", { name: "Digital account", description: "" });
    await send("POST", "/api/products/digital-account/features", { name: "Pix", description: "", question: "Why?" });
    const added: Response = await upload(ANA, "kind=screen&fileName=draft.png&title=O%20assistente%20monta%20o%20Pix", PNG);
    const screen: { id: number; title: string } = await added.json();
    const list: Response = await sendAs(null, "GET", "/api/features/pix/attachments", undefined);
    const file: Response = await fetch(`${baseUrl}/api/attachments/${screen.id}/file`);

    expect(added.status).toBe(201);
    expect(screen.title).toBe("O assistente monta o Pix");
    expect(await list.json()).toMatchObject([{ id: screen.id, mediaType: "image/png", addedBy: "Ana Souza" }]);
    expect(file.headers.get("content-type")).toBe("image/png");
    expect(Array.from(new Uint8Array(await file.arrayBuffer()))).toEqual(Array.from(PNG));
  });

  it("refuses nobody, a renamed file, a missing name and a file over 5 MB", async (): Promise<void> => {
    await send("POST", "/api/products", { name: "Digital account", description: "" });
    await send("POST", "/api/products/digital-account/features", { name: "Pix", description: "", question: "Why?" });
    const fromNobody: Response = await upload(null, "kind=screen&fileName=a.png&title=", PNG);
    const renamed: Response = await upload(ANA, "kind=screen&fileName=a.png&title=", new TextEncoder().encode("PK not an image"));
    const noName: Response = await upload(ANA, "kind=screen&title=", PNG);
    const tooBig: Response = await upload(ANA, "kind=screen&fileName=a.png&title=", new Uint8Array(5 * 1024 * 1024 + 1));

    expect([fromNobody.status, renamed.status, noName.status, tooBig.status]).toEqual([401, 400, 400, 413]);
    expect(await tooBig.json()).toMatchObject({ error: "The file is larger than 5 MB" });
  });
});

describe("product metrics (PRD 01, R5)", (): void => {
  it("answers with no month for a product without figures, and 404 for an unknown one", async (): Promise<void> => {
    await send("POST", "/api/products", { name: "Digital account", description: "" });
    const empty: Response = await sendAs(null, "GET", "/api/products/digital-account/metrics", undefined);
    const unknown: Response = await sendAs(null, "GET", "/api/products/nope/metrics", undefined);

    expect(await empty.json()).toEqual({ month: null, cards: [] });
    expect(unknown.status).toBe(404);
  });
});
