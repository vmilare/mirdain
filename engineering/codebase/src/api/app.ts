import express from "express";
import type { Express, NextFunction, Request, RequestHandler, Response } from "express";
import type { DatabaseSync } from "node:sqlite";
import { ZodError } from "zod";
import type { AssumptionKey, Evidence, IsoDate } from "../domain/assumption.ts";
import type { SuggestionStatus } from "../domain/suggestion.ts";
import { actualsTemplate, assumptionsTemplate, exportCaseWorkbook, parseActualsImport, parseAssumptionsImport } from "../io/excel.ts";
import type { ImportedAssumption, ReportLanguage } from "../io/excel.ts";
import { assumptionKeySchema, requiredTextSchema } from "../io/schemas.ts";
import type { ActualEntry } from "../model/actuals.ts";
import { ModelInputError } from "../model/checks.ts";
import { listInitiatives } from "../storage/initiatives.ts";
import {
  addEvidence,
  changeAssumption,
  createInitiative,
  getCaseView,
  requireInitiative,
  runCase,
} from "../service/case-service.ts";
import type { CaseResults, CaseView } from "../service/case-service.ts";
import { importAssumptions } from "../service/import-service.ts";
import { ConflictError, NotFoundError, ValidationError } from "../service/errors.ts";
import {
  acceptSuggestion,
  listAcceptedInsights,
  listInbox,
  proposeSuggestion,
  rejectSuggestion,
} from "../service/inbox-service.ts";
import { compareVersion, freezeCase, listActuals, listVersions, recordActuals } from "../service/version-service.ts";
import {
  addEvidenceSchema,
  changeAssumptionSchema,
  decisionSchema,
  freezeSchema,
  idParamSchema,
  newInitiativeSchema,
  proposeSchema,
  recordActualsSchema,
  rejectSchema,
  statusQuerySchema,
} from "./requests.ts";
import type {
  AddEvidenceRequest,
  ChangeAssumptionRequest,
  FreezeRequest,
  NewInitiativeRequest,
  ProposeRequest,
  RecordActualsRequest,
  RejectRequest,
} from "./requests.ts";

// The HTTP API the web app talks to. Each route does three things only:
// check the request with zod, call one service function, send the result.
// No business logic lives here (decided 2026-10-21).
//
// Responses are JSON. Decimals become text ("1234.56") on their own, through
// decimal.js's toJSON(), so money never travels as a float.
//
// `today` is a function, not a value, so a server that runs past midnight
// stamps changes with the right date, and tests can fix the date.
export function createApp(database: DatabaseSync, today: () => IsoDate): Express {
  const app: Express = express();
  app.use(express.json());

  app.get("/api/initiatives", (request: Request, response: Response): void => {
    response.json(listInitiatives(database));
  });

  app.post("/api/initiatives", (request: Request, response: Response): void => {
    const body: NewInitiativeRequest = newInitiativeSchema.parse(request.body);
    createInitiative(database, { ...body, template: "retention", createdOn: today() });
    response.status(201).json(getCaseView(database, body.id));
  });

  app.get("/api/initiatives/:id", (request: Request, response: Response): void => {
    response.json(getCaseView(database, String(request.params.id)));
  });

  app.get("/api/initiatives/:id/results", (request: Request, response: Response): void => {
    response.json(runCase(database, String(request.params.id)));
  });

  app.put("/api/initiatives/:id/assumptions/:key", (request: Request, response: Response): void => {
    const key: AssumptionKey = assumptionKeySchema.parse(request.params.key);
    const body: ChangeAssumptionRequest = changeAssumptionSchema.parse(request.body);
    response.json(changeAssumption(database, String(request.params.id), key, body.change, body.changedBy, today()));
  });

  app.post("/api/initiatives/:id/assumptions/:key/evidence", (request: Request, response: Response): void => {
    const key: AssumptionKey = assumptionKeySchema.parse(request.params.key);
    const body: AddEvidenceRequest = addEvidenceSchema.parse(request.body);
    const evidence: Evidence = {
      type: body.type,
      description: body.description,
      reference: body.reference,
      addedOn: today(),
      addedBy: body.addedBy,
    };
    response.status(201).json(addEvidence(database, String(request.params.id), key, evidence));
  });

  app.get("/api/initiatives/:id/suggestions", (request: Request, response: Response): void => {
    const status: SuggestionStatus | null = statusQuerySchema.parse(request.query.status);
    response.json(listInbox(database, String(request.params.id), status));
  });

  app.post("/api/initiatives/:id/suggestions", (request: Request, response: Response): void => {
    const body: ProposeRequest = proposeSchema.parse(request.body);
    response
      .status(201)
      .json(proposeSuggestion(database, String(request.params.id), body.payload, body.proposedBy, today()));
  });

  app.post("/api/suggestions/:id/accept", (request: Request, response: Response): void => {
    const id: number = idParamSchema.parse(request.params.id);
    response.json(acceptSuggestion(database, id, decisionSchema.parse(request.body), today()));
  });

  app.post("/api/suggestions/:id/reject", (request: Request, response: Response): void => {
    const id: number = idParamSchema.parse(request.params.id);
    const body: RejectRequest = rejectSchema.parse(request.body);
    response.json(rejectSuggestion(database, id, body.decidedBy, today()));
  });

  app.get("/api/initiatives/:id/insights", (request: Request, response: Response): void => {
    response.json(listAcceptedInsights(database, String(request.params.id)));
  });

  app.get("/api/initiatives/:id/versions", (request: Request, response: Response): void => {
    response.json(listVersions(database, String(request.params.id)));
  });

  app.post("/api/initiatives/:id/versions", (request: Request, response: Response): void => {
    const body: FreezeRequest = freezeSchema.parse(request.body);
    response.status(201).json(freezeCase(database, String(request.params.id), body.label, body.scenario, today()));
  });

  app.get("/api/versions/:id/comparison", (request: Request, response: Response): void => {
    response.json(compareVersion(database, idParamSchema.parse(request.params.id)));
  });

  app.get("/api/initiatives/:id/actuals", (request: Request, response: Response): void => {
    response.json(listActuals(database, String(request.params.id)));
  });

  app.post("/api/initiatives/:id/actuals", (request: Request, response: Response): void => {
    const body: RecordActualsRequest = recordActualsSchema.parse(request.body);
    response.json(recordActuals(database, String(request.params.id), body.entries, body.recordedBy, today()));
  });

  addExcelRoutes(app, database, today);

  app.use(sendError);
  return app;
}

const XLSX_TYPE: string = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

// F16: export, downloadable templates and uploads. Uploads arrive as the
// file's raw bytes (Content-Type: application/octet-stream).
function addExcelRoutes(app: Express, database: DatabaseSync, today: () => IsoDate): void {
  const rawFile: RequestHandler = express.raw({ type: "application/octet-stream", limit: "5mb" });

  app.get("/api/initiatives/:id/export.xlsx", async (request: Request, response: Response): Promise<void> => {
    const id: string = String(request.params.id);
    const view: CaseView = getCaseView(database, id);
    const results: CaseResults | null = view.missing.length === 0 ? runCase(database, id) : null;
    sendWorkbook(response, `${id}.xlsx`, await exportCaseWorkbook(view, results, languageOf(request)));
  });

  app.get("/api/initiatives/:id/templates/assumptions.xlsx", async (request: Request, response: Response): Promise<void> => {
    const id: string = String(request.params.id);
    sendWorkbook(response, `${id}-assumptions.xlsx`, await assumptionsTemplate(getCaseView(database, id), languageOf(request)));
  });

  app.get("/api/initiatives/:id/templates/actuals.xlsx", async (request: Request, response: Response): Promise<void> => {
    const id: string = String(request.params.id);
    const horizon: number = requireInitiative(database, id).horizonMonths;
    sendWorkbook(response, `${id}-actuals.xlsx`, await actualsTemplate(horizon, languageOf(request)));
  });

  app.post("/api/initiatives/:id/import/assumptions", rawFile, async (request: Request, response: Response): Promise<void> => {
    const by: string = requiredTextSchema.parse(request.query.by);
    const rows: ImportedAssumption[] = await parseAssumptionsImport(uploadedFile(request));
    const count: number = importAssumptions(database, String(request.params.id), rows, by, today());
    response.json({ imported: count });
  });

  app.post("/api/initiatives/:id/import/actuals", rawFile, async (request: Request, response: Response): Promise<void> => {
    const by: string = requiredTextSchema.parse(request.query.by);
    const entries: ActualEntry[] = await parseActualsImport(uploadedFile(request));
    recordActuals(database, String(request.params.id), entries, by, today());
    response.json({ imported: entries.length });
  });
}

function languageOf(request: Request): ReportLanguage {
  return request.query.language === "pt-BR" ? "pt-BR" : "en";
}

function uploadedFile(request: Request): Buffer {
  const body: unknown = request.body;
  if (!Buffer.isBuffer(body) || body.length === 0) {
    throw new ValidationError("Send the .xlsx file as the request body (application/octet-stream)");
  }
  return body;
}

function sendWorkbook(response: Response, fileName: string, file: Buffer): void {
  response.setHeader("Content-Type", XLSX_TYPE);
  response.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
  response.send(file);
}

// For a 400 from zod: which field was wrong and why.
export interface FieldIssue {
  path: string;
  message: string;
}

export interface ErrorBody {
  error: string;
  issues: FieldIssue[];
}

// Express recognizes an error handler by its four parameters.
function sendError(error: unknown, request: Request, response: Response, next: NextFunction): void {
  const status: number = statusFor(error);
  const body: ErrorBody = { error: messageFor(error), issues: issuesFor(error) };
  if (status === 500) {
    console.error(error);
  }
  response.status(status).json(body);
}

function statusFor(error: unknown): number {
  if (error instanceof NotFoundError) {
    return 404;
  }
  if (error instanceof ConflictError) {
    return 409;
  }
  if (error instanceof ValidationError || error instanceof ModelInputError || error instanceof ZodError) {
    return 400;
  }
  // express.json() marks a body that isn't valid JSON with status 400.
  if (error instanceof SyntaxError) {
    return 400;
  }
  return 500;
}

function messageFor(error: unknown): string {
  if (error instanceof ZodError) {
    return "The request doesn't have the expected shape";
  }
  if (statusFor(error) === 500) {
    // Details of a bug stay in the server log, not in the response.
    return "Something went wrong on the server";
  }
  if (error instanceof Error) {
    return error.message;
  }
  return "Unknown error";
}

function issuesFor(error: unknown): FieldIssue[] {
  if (!(error instanceof ZodError)) {
    return [];
  }
  const issues: FieldIssue[] = [];
  for (const issue of error.issues) {
    issues.push({ path: issue.path.join("."), message: issue.message });
  }
  return issues;
}
