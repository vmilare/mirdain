import express from "express";
import type { Express, NextFunction, Request, RequestHandler, Response } from "express";
import type { DatabaseSync } from "node:sqlite";
import { ZodError } from "zod";
import type { AssumptionKey, Evidence, IsoDate } from "../domain/assumption.ts";
import type { ProductDetails, User } from "../domain/portfolio.ts";
import type { SuggestionStatus } from "../domain/suggestion.ts";
import { actualsTemplate, assumptionsTemplate, exportCaseWorkbook, parseActualsImport, parseAssumptionsImport } from "../io/excel.ts";
import type { ImportedAssumption, ReportLanguage } from "../io/excel.ts";
import { assumptionKeySchema, briefQuestionSchema, leverIdSchema } from "../io/schemas.ts";
import type { BriefQuestion } from "../domain/brief.ts";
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
import type { Decision } from "../service/inbox-service.ts";
import { importAssumptions } from "../service/import-service.ts";
import { ConflictError, ForbiddenError, NotFoundError, UnauthorizedError, ValidationError } from "../service/errors.ts";
import {
  acceptSuggestion,
  adaptSuggestion,
  keepSizingDraft,
  listAcceptedInsights,
  listInbox,
  proposeSuggestion,
  rejectSuggestion,
} from "../service/inbox-service.ts";
import { addFeature, addHypotheticalProduct, addProduct, getFeature, getPortfolio, getProduct, renameProduct } from "../service/portfolio-service.ts";
import type { FeatureView, NewFeature } from "../service/portfolio-service.ts";
import { GOALS_RUN_KEY, NO_ANALYST } from "../agent/analyst-runner.ts";
import { getFeatureOverview } from "../service/feature-overview-service.ts";
import { acceptLine, declineLine, getProductLines, proposeLine } from "../service/pnl-line-service.ts";
import { readLines } from "../storage/pnl-lines.ts";
import { getLanding, setLanding } from "../service/feature-landing-service.ts";
import { getLaunchPlan, setLaunchPlanValue } from "../service/launch-plan-service.ts";
import { pitchLines } from "../service/pitch-lines-service.ts";
import { exportProForma } from "../io/pro-forma-excel.ts";
import type { Wire } from "../io/wire.ts";
import type { LaunchPlanEntry } from "../domain/launch-plan.ts";
import type { LandingChoice } from "../service/feature-landing-service.ts";
import { getProductPnl, getProductsOverview } from "../service/product-overview-service.ts";
import type { LineProposal } from "../domain/pnl-lines.ts";
import { addToForecast, getForecast, removeFromForecast } from "../service/forecast-service.ts";
import { freezePitch, getPitch, pitchContent } from "../service/pitch-service.ts";
import type { PitchContent, PitchVersion, PitchView } from "../service/pitch-service.ts";
import { exportPitchWorkbook } from "../io/pitch-excel.ts";
import { getCompanySetup, ownLinesForStatements, signProfile, templateEndMonth, uploadStatements } from "../service/company-setup-service.ts";
import type { CompanySetupView } from "../service/company-setup-service.ts";
import { statementsTemplate } from "../io/statements-excel.ts";
import { PERIOD_KINDS } from "../model/company/financials.ts";
import type { PeriodKind } from "../model/company/financials.ts";
import { getCompanyBurn, getCompanyOverview, getCompanyStatements, getCompanyValue, getProForma, parseSelections } from "../service/company-financials-service.ts";
import type { FeatureSelection } from "../service/company-financials-service.ts";
import type { PitchStamp } from "../io/pitch-excel.ts";
import type { AnalystRunner } from "../agent/analyst-runner.ts";
import { getProductMetrics } from "../service/metrics-service.ts";
import {
  addAttachment,
  getAttachmentFile,
  getAttachments,
  hideAttachment,
  moveAttachment,
  retitleAttachment,
} from "../service/attachment-service.ts";
import type { AttachmentFile, NewUpload } from "../service/attachment-service.ts";
import { getBrief, saveBriefAnswer, saveTargetMetrics } from "../service/brief-service.ts";
import { getLeverMap } from "../service/lever-map-service.ts";
import { addDriver, setRange } from "../service/value-driver-service.ts";
import { getSizing, removeCostLine, runSizing, setBandReason, setCostLine, setDriverGoal, setDriverTarget, setFactorValues, setRollout } from "../service/sizing-service.ts";
import type { SizingTarget } from "../domain/sizing.ts";
import type { SizingGap } from "../service/sizing-service.ts";

import type { LeverId } from "../domain/levers.ts";
import { addRisk, answerNotDesigned, applyGapToCase, closeGapWithNote, getMissing } from "../service/missing-service.ts";
import type { AppliedFinding } from "../service/missing-service.ts";
import { advanceFeature, checkCurrentStep } from "../service/journey-service.ts";
import { listCards } from "../service/card-service.ts";
import { getDecisions } from "../service/decision-service.ts";
import { reopenStep } from "../service/status-service.ts";
import { getCompanyValuation, setCompanyValuation } from "../service/valuation-service.ts";
import { acceptGoal, dismissGoal, getCompanyGoals, getFeatureGoals, retireGoal, reviewFeatureGoal, setMainGoal, writeGoalStatement } from "../service/company-goals-service.ts";
import type { GoalsSetup } from "../service/company-goals-service.ts";
import type { ValuationChange } from "../service/valuation-service.ts";
import { addUser, listUsers, removeUser } from "../service/user-service.ts";
import { compareVersion, freezeCase, listActuals, listVersions, recordActuals } from "../service/version-service.ts";
import {
  acceptSchema,
  adaptSchema,
  addEvidenceSchema,
  applyGapSchema,
  changeAssumptionSchema,
  freezeSchema,
  idParamSchema,
  moveAttachmentSchema,
  moveSchema,
  newFeatureSchema,
  newInitiativeSchema,
  newUserSchema,
  noteGapSchema,
  addRiskSchema,
  addDriverSchema,
  setRangeSchema,
  rolloutSchema,
  goalSchema,
  bandReasonSchema,
  costSchema,
  removeCostSchema,
  factorValuesSchema,
  sizingTargetSchema,
  keepDraftSchema,
  targetSchema,
  askAnalystSchema,
  goalTextSchema,
  productDetailsSchema,
  proposeSchema,
  recordActualsSchema,
  reopenSchema,
  retitleSchema,
  saveAnswerSchema,
  saveTargetsSchema,
  uploadQuerySchema,
  monthsQuerySchema,
  statusQuerySchema,
  valuationSchema,
  lineProposalSchema,
  declineLineSchema,
  newProductSchema,
  landingSchema,
  launchPlanEntrySchema,
} from "./requests.ts";
import type {
  AcceptRequest,
  AdaptRequest,
  AddEvidenceRequest,
  ChangeAssumptionRequest,
  MoveAttachmentRequest,
  NoteGapRequest,
  AddRiskRequest,
  AddDriverRequest,
  SetRangeRequest,
  RolloutRequest,
  GoalRequest,
  BandReasonRequest,
  CostRequest,
  RemoveCostRequest,
  FactorValuesRequest,
  KeepDraftRequest,
  TargetRequest,
  AskAnalystRequest,
  GoalTextRequest,
  ReopenRequest,
  RetitleRequest,
  SaveAnswerRequest,
  SaveTargetsRequest,
  FreezeRequest,
  NewInitiativeRequest,
  NewUserRequest,
  ProposeRequest,
  RecordActualsRequest,
  DeclineLineRequest,
  NewProductRequest,
} from "./requests.ts";
import { requireSignedIn, requireSignedInAnyRole } from "./signed-in.ts";
import type { SignedInMiddleware, SignedResponse } from "./signed-in.ts";

// What keeps value sizing's case from running (the others only keep the
// step from being finished).
const RUN_GAPS: SizingGap["kind"][] = ["rollout", "settle", "factor", "cost-month"];

// The HTTP API the web app talks to. Each route does three things only:
// check the request with zod, call one service function, send the result.
// No business logic lives here (decided 2026-10-21).
//
// Responses are JSON. Decimals become text ("1234.56") on their own, through
// decimal.js's toJSON(), so money never travels as a float.
//
// `today` is a function, not a value, so a server that runs past midnight
// stamps changes with the right date, and tests can fix the date.
export function createApp(database: DatabaseSync, today: () => IsoDate, analyst: AnalystRunner = NO_ANALYST): Express {
  const app: Express = express();
  app.use(express.json());
  // Put before every route that changes something (see signed-in.ts).
  const signed: SignedInMiddleware = requireSignedIn(database);

  addUserRoutes(app, database, signed, today);
  addPortfolioRoutes(app, database, signed, today, analyst);
  addBriefRoutes(app, database, signed, today);
  addValuationRoutes(app, database, signed, today);
  addAttachmentRoutes(app, database, signed, today);

  app.get("/api/initiatives", (request: Request, response: Response): void => {
    response.json(listInitiatives(database));
  });

  app.post("/api/initiatives", signed, (request: Request, response: SignedResponse): void => {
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

  app.put("/api/initiatives/:id/assumptions/:key", signed, (request: Request, response: SignedResponse): void => {
    const key: AssumptionKey = assumptionKeySchema.parse(request.params.key);
    const body: ChangeAssumptionRequest = changeAssumptionSchema.parse(request.body);
    const by: string = response.locals.user.name;
    response.json(changeAssumption(database, String(request.params.id), key, body.change, by, today()));
  });

  app.post("/api/initiatives/:id/assumptions/:key/evidence", signed, (request: Request, response: SignedResponse): void => {
    const key: AssumptionKey = assumptionKeySchema.parse(request.params.key);
    const body: AddEvidenceRequest = addEvidenceSchema.parse(request.body);
    const evidence: Evidence = {
      type: body.type,
      description: body.description,
      reference: body.reference,
      addedOn: today(),
      addedBy: response.locals.user.name,
    };
    response.status(201).json(addEvidence(database, String(request.params.id), key, evidence));
  });

  app.get("/api/initiatives/:id/suggestions", (request: Request, response: Response): void => {
    const status: SuggestionStatus | null = statusQuerySchema.parse(request.query.status);
    response.json(listInbox(database, String(request.params.id), status));
  });

  // Claude proposes through the MCP server; a person can also propose here.
  app.post("/api/initiatives/:id/suggestions", signed, (request: Request, response: SignedResponse): void => {
    const body: ProposeRequest = proposeSchema.parse(request.body);
    const by: string = response.locals.user.name;
    response.status(201).json(proposeSuggestion(database, String(request.params.id), body.payload, by, today()));
  });

  app.post("/api/suggestions/:id/accept", signed, (request: Request, response: SignedResponse): void => {
    const id: number = idParamSchema.parse(request.params.id);
    const body: AcceptRequest = acceptSchema.parse(request.body);
    const decision: Decision = { owner: body.owner, decidedBy: response.locals.user.name };
    response.json(acceptSuggestion(database, id, decision, today()));
  });

  app.post("/api/suggestions/:id/adapt", signed, (request: Request, response: SignedResponse): void => {
    const id: number = idParamSchema.parse(request.params.id);
    const body: AdaptRequest = adaptSchema.parse(request.body);
    const decision: Decision = { owner: body.owner, decidedBy: response.locals.user.name };
    response.json(adaptSuggestion(database, id, body.values, decision, today()));
  });

  // The analyst's value sizing draft, kept with the PM's changes.
  app.post("/api/suggestions/:id/keep-draft", signed, (request: Request, response: SignedResponse): void => {
    const id: number = idParamSchema.parse(request.params.id);
    const body: KeepDraftRequest = keepDraftSchema.parse(request.body);
    const decision: Decision = { owner: body.owner, decidedBy: response.locals.user.name };
    response.json(keepSizingDraft(database, id, body.overrides, decision, today(), body.skippedCosts));
  });

  app.post("/api/suggestions/:id/reject", signed, (request: Request, response: SignedResponse): void => {
    const id: number = idParamSchema.parse(request.params.id);
    response.json(rejectSuggestion(database, id, response.locals.user.name, today()));
  });

  app.get("/api/initiatives/:id/insights", (request: Request, response: Response): void => {
    response.json(listAcceptedInsights(database, String(request.params.id)));
  });

  app.get("/api/initiatives/:id/versions", (request: Request, response: Response): void => {
    response.json(listVersions(database, String(request.params.id)));
  });

  app.post("/api/initiatives/:id/versions", signed, (request: Request, response: SignedResponse): void => {
    const body: FreezeRequest = freezeSchema.parse(request.body);
    response.status(201).json(freezeCase(database, String(request.params.id), body.label, body.scenario, today()));
  });

  app.get("/api/versions/:id/comparison", (request: Request, response: Response): void => {
    response.json(compareVersion(database, idParamSchema.parse(request.params.id)));
  });

  app.get("/api/initiatives/:id/actuals", (request: Request, response: Response): void => {
    response.json(listActuals(database, String(request.params.id)));
  });

  app.post("/api/initiatives/:id/actuals", signed, (request: Request, response: SignedResponse): void => {
    const body: RecordActualsRequest = recordActualsSchema.parse(request.body);
    const by: string = response.locals.user.name;
    response.json(recordActuals(database, String(request.params.id), body.entries, by, today()));
  });

  addExcelRoutes(app, database, signed, today);

  app.use(sendError);
  return app;
}

// R15: anyone may see who has access (the sign-in list needs it before anyone
// is signed in); only Finance adds and removes (the service checks).
function addUserRoutes(app: Express, database: DatabaseSync, signed: SignedInMiddleware, today: () => IsoDate): void {
  app.get("/api/users", (request: Request, response: Response): void => {
    response.json(listUsers(database));
  });

  app.post("/api/users", signed, (request: Request, response: SignedResponse): void => {
    const body: NewUserRequest = newUserSchema.parse(request.body);
    const by: User = response.locals.user;
    response.status(201).json(addUser(database, body.name, body.role, by, today()));
  });

  app.delete("/api/users/:id", signed, (request: Request, response: SignedResponse): void => {
    response.json(removeUser(database, String(request.params.id), response.locals.user, today()));
  });
}

// The company, its products and their features (PRD 01, R2 to R4).
function addPortfolioRoutes(app: Express, database: DatabaseSync, signed: SignedInMiddleware, today: () => IsoDate, analyst: AnalystRunner): void {
  // The sidebar's tree: company, products, and each product's features.
  app.get("/api/portfolio", (request: Request, response: Response): void => {
    response.json(getPortfolio(database));
  });

  app.post("/api/products", signed, (request: Request, response: SignedResponse): void => {
    const body: NewProductRequest = newProductSchema.parse(request.body);
    const details: ProductDetails = { name: body.name, description: body.description };
    if (body.kind === "hypothetical") {
      response.status(201).json(addHypotheticalProduct(database, details, response.locals.user, today()));
      return;
    }
    response.status(201).json(addProduct(database, details, response.locals.user, today()));
  });

  app.get("/api/products/:id", (request: Request, response: Response): void => {
    response.json(getProduct(database, String(request.params.id)));
  });

  // R5: the product's metrics for its latest month, computed by the model.
  app.get("/api/products/:id/metrics", (request: Request, response: Response): void => {
    response.json(getProductMetrics(database, String(request.params.id)));
  });

  app.patch("/api/products/:id", signed, (request: Request, response: SignedResponse): void => {
    const body: ProductDetails = productDetailsSchema.parse(request.body);
    response.json(renameProduct(database, String(request.params.id), body));
  });

  app.post("/api/products/:id/features", signed, (request: Request, response: SignedResponse): void => {
    const body: NewFeature = newFeatureSchema.parse(request.body);
    response.status(201).json(addFeature(database, String(request.params.id), body, response.locals.user, today()));
  });

  app.get("/api/features/:id", (request: Request, response: Response): void => {
    response.json(getFeature(database, String(request.params.id)));
  });

  // R16: move a feature one step along its journey, signed by the user.
  app.post("/api/features/:id/status", signed, (request: Request, response: SignedResponse): void => {
    const id: string = String(request.params.id);
    // Parsed only to refuse anything but "next": forward only once the
    // current step is finished (decision log, 2026-11-20).
    moveSchema.parse(request.body);
    advanceFeature(database, id, response.locals.user, today());
    const view: FeatureView = getFeature(database, id);
    // Entering value sizing starts the analyst's first pass (founder,
    // 2026-12-02): the PM finds a first draft instead of empty fields.
    if (view.status.current.step === "ideation" && analyst.available) {
      analyst.start(id, view.feature.name, null);
    }
    response.json(view);
  });

  // ---- Company setup (PRD 02), led by Finance ----

  const anyRole: SignedInMiddleware = requireSignedInAnyRole(database);
  const statementsFile: RequestHandler = express.raw({ type: "application/octet-stream", limit: "5mb" });

  app.get("/api/company/setup", (_request: Request, response: Response): void => {
    response.json(getCompanySetup(database));
  });

  app.get("/api/company/setup/template", (request: Request, response: Response, next: NextFunction): void => {
    const setup: CompanySetupView = getCompanySetup(database);
    statementsTemplate(setup.products, ownLinesForStatements(database), templateEndMonth(database, today()), languageOf(request))
      .then((file: Buffer): void => sendWorkbook(response, "company-statements-template.xlsx", file))
      .catch(next);
  });

  app.post("/api/company/setup/statements", anyRole, statementsFile, async (request: Request, response: SignedResponse): Promise<void> => {
    const name: string = typeof request.query.name === "string" ? request.query.name : "statements.xlsx";
    response.json(await uploadStatements(database, uploadedFile(request), name, response.locals.user, today()));
  });

  app.post("/api/company/setup/sign", anyRole, (_request: Request, response: SignedResponse): void => {
    response.json(signProfile(database, response.locals.user, today()));
  });

  // ---- The company's goals (founder, 2026-12-04) ----

  app.get("/api/company/goals", (request: Request, response: Response): void => {
    response.json({ ...getCompanyGoals(database, selectionsOf(request)), analyst: { available: analyst.available, runs: analyst.runs(GOALS_RUN_KEY) } });
  });

  // The Head of Product writes the text; the analyst then translates it.
  app.post("/api/company/goals/statement", anyRole, (request: Request, response: SignedResponse): void => {
    const body: GoalTextRequest = goalTextSchema.parse(request.body);
    writeGoalStatement(database, body.text, response.locals.user, today());
    if (analyst.available) {
      analyst.startGoals();
    }
    response.json({ ...getCompanyGoals(database, []), analyst: { available: analyst.available, runs: analyst.runs(GOALS_RUN_KEY) } });
  });

  app.post("/api/company/goals/analyst", anyRole, (_request: Request, response: SignedResponse): void => {
    if (!analyst.available) {
      throw new ConflictError("No analyst can run here: Claude Code isn't set up for this app");
    }
    analyst.startGoals();
    response.json({ ...getCompanyGoals(database, []), analyst: { available: analyst.available, runs: analyst.runs(GOALS_RUN_KEY) } });
  });

  // Finance decides on each proposed goal.
  app.post("/api/company/goals/:goalId/:decision", anyRole, (request: Request, response: SignedResponse): void => {
    const goalId: number = Number(request.params.goalId);
    // Object.hasOwn: a plain object also "has" built-ins like "constructor",
    // which must not count as decisions.
    const name: string = String(request.params.decision);
    const decide: GoalDecision | undefined = Object.hasOwn(GOAL_DECISIONS, name) ? GOAL_DECISIONS[name] : undefined;
    if (decide === undefined || !Number.isInteger(goalId)) {
      throw new NotFoundError("No such goal decision");
    }
    decide(database, goalId, response.locals.user, today());
    response.json({ ...getCompanyGoals(database, []), analyst: { available: analyst.available, runs: analyst.runs(GOALS_RUN_KEY) } });
  });

  // One feature against the goals, and the PM's review of one it works against.
  app.get("/api/features/:id/goals", (request: Request, response: Response): void => {
    response.json(getFeatureGoals(database, String(request.params.id)));
  });

  app.post("/api/features/:id/goals/:goalId/review", signed, (request: Request, response: SignedResponse): void => {
    const body: GoalTextRequest = goalTextSchema.parse(request.body);
    response.json(reviewFeatureGoal(database, String(request.params.id), Number(request.params.goalId), body.text, response.locals.user, today()));
  });

  // ---- The company's financials (PRD 02, R10 to R12): read by everyone ----

  app.get("/api/company/overview", (_request: Request, response: Response): void => {
    response.json(getCompanyOverview(database));
  });

  app.get("/api/company/statements", (request: Request, response: Response): void => {
    response.json(getCompanyStatements(database, periodKindOf(request)));
  });

  app.get("/api/company/burn", (_request: Request, response: Response): void => {
    response.json(getCompanyBurn(database));
  });

  // ?features=featureId:scenario,… switches features on; nothing is saved.
  app.get("/api/company/pro-forma", (request: Request, response: Response): void => {
    response.json(getProForma(database, selectionsOf(request), periodKindOf(request)));
  });

  // The pro forma as on screen, as a workbook for Finance (PRD 02, R14).
  app.get("/api/company/pro-forma/workbook", (request: Request, response: Response, next: NextFunction): void => {
    exportProForma(getProForma(database, selectionsOf(request), periodKindOf(request)), languageOf(request))
      .then((file: Buffer): void => sendWorkbook(response, "company-pro-forma.xlsx", file))
      .catch(next);
  });

  app.get("/api/company/value", (request: Request, response: Response): void => {
    response.json(getCompanyValue(database, selectionsOf(request)));
  });

  // Features › All features: in analysis and analyzed, by product
  // (founder, 2026-12-04).
  app.get("/api/features-overview", (request: Request, response: Response): void => {
    response.json(getFeatureOverview(database));
  });

  // ---- The company forecast (founder, 2026-12-04) ----
  // After the pitch: the feature joins the forecast with its newest frozen
  // version, or leaves it. The service checks who may (not Finance).
  app.get("/api/features/:id/forecast", (request: Request, response: Response): void => {
    response.json(getForecast(database, String(request.params.id)));
  });

  app.post("/api/features/:id/forecast/add", signed, (request: Request, response: SignedResponse): void => {
    response.json(addToForecast(database, String(request.params.id), response.locals.user, today()));
  });

  // Where the feature's money lands on its product's P&L (4B).
  // A new product's launch plan (PRD 08, R2).
  app.get("/api/products/:id/launch-plan", (request: Request, response: Response): void => {
    response.json(getLaunchPlan(database, String(request.params.id)));
  });

  app.put("/api/products/:id/launch-plan/:lever", signed, (request: Request, response: SignedResponse): void => {
    const lever: LeverId = leverIdSchema.parse(request.params.lever);
    const body: LaunchPlanEntry = launchPlanEntrySchema.parse(request.body);
    response.json(setLaunchPlanValue(database, String(request.params.id), lever, body, response.locals.user, today()));
  });

  app.get("/api/features/:id/landing", (request: Request, response: Response): void => {
    response.json(getLanding(database, String(request.params.id)));
  });

  app.post("/api/features/:id/landing", signed, (request: Request, response: SignedResponse): void => {
    const body: LandingChoice = landingSchema.parse(request.body);
    response.json(setLanding(database, String(request.params.id), body, response.locals.user, today()));
  });

  app.post("/api/features/:id/forecast/remove", signed, (request: Request, response: SignedResponse): void => {
    response.json(removeFromForecast(database, String(request.params.id), response.locals.user, today()));
  });

  // ---- Products › All products and a product's P&L (founder, 2026-12-04) ----

  app.get("/api/products-overview", (_request: Request, response: Response): void => {
    response.json(getProductsOverview(database));
  });

  app.get("/api/products/:id/pnl", (request: Request, response: Response): void => {
    response.json(getProductPnl(database, String(request.params.id)));
  });

  // ---- A product's own P&L lines (founder, 2026-12-04) ----

  app.get("/api/products/:id/lines", (request: Request, response: Response): void => {
    response.json(getProductLines(database, String(request.params.id)));
  });

  // Every line, every product: Finance's queue and the statements' names.
  // Accepting and declining are Finance's (the service checks the role),
  // so those two routes let any signed-in role through.
  app.get("/api/pnl-lines", (_request: Request, response: Response): void => {
    response.json(readLines(database));
  });

  app.post("/api/products/:id/lines", signed, (request: Request, response: SignedResponse): void => {
    const body: LineProposal = lineProposalSchema.parse(request.body);
    response.json(proposeLine(database, String(request.params.id), body, response.locals.user, today()));
  });

  app.post("/api/pnl-lines/:id/accept", anyRole, (request: Request, response: SignedResponse): void => {
    response.json(acceptLine(database, String(request.params.id), response.locals.user, today()));
  });

  app.post("/api/pnl-lines/:id/decline", anyRole, (request: Request, response: SignedResponse): void => {
    const body: DeclineLineRequest = declineLineSchema.parse(request.body);
    response.json(declineLine(database, String(request.params.id), body.note, response.locals.user, today()));
  });

  // ---- The pitch (PRD 06) ----

  app.get("/api/features/:id/pitch", (request: Request, response: Response): void => {
    response.json(getPitch(database, String(request.params.id), today()));
  });

  app.post("/api/features/:id/pitch/freeze", signed, (request: Request, response: SignedResponse): void => {
    response.json(freezePitch(database, String(request.params.id), response.locals.user, today()));
  });

  // The workbook of the live pitch, or of a frozen version (?version=2).
  app.get("/api/features/:id/pitch/workbook", (request: Request, response: Response, next: NextFunction): void => {
    const id: string = String(request.params.id);
    const version: number | null = typeof request.query.version === "string" && /^\d+$/.test(request.query.version) ? Number(request.query.version) : null;
    const pitch: PitchView = getPitch(database, id, today());
    const frozen: PitchVersion | undefined = version === null ? undefined : pitch.frozen.find((item: PitchVersion): boolean => item.version === version);
    const stamp: PitchStamp = { version: frozen?.version ?? null, frozenOn: frozen?.frozenOn ?? null, frozenBy: frozen?.frozenBy ?? null };
    const content: Wire<PitchContent> = pitchContent(database, id, version, today());
    exportPitchWorkbook(content, stamp, languageOf(request), pitchLines(database, id, content))
      .then((file: Buffer): void => sendWorkbook(response, `pitch-${id}${version === null ? "" : `-v${version}`}.xlsx`, file))
      .catch(next);
  });

  // The analyst's runs for a feature, and asking it something (step 5).
  app.get("/api/features/:id/analyst", (request: Request, response: Response): void => {
    const id: string = String(request.params.id);
    getFeature(database, id);
    response.json({ available: analyst.available, runs: analyst.runs(id) });
  });

  app.post("/api/features/:id/analyst", signed, (request: Request, response: SignedResponse): void => {
    const id: string = String(request.params.id);
    const body: AskAnalystRequest = askAnalystSchema.parse(request.body);
    const view: FeatureView = getFeature(database, id);
    if (!analyst.available) {
      throw new ConflictError("No analyst can run here: Claude Code isn't set up for this app");
    }
    analyst.start(id, view.feature.name, body.question);
    response.json({ available: analyst.available, runs: analyst.runs(id) });
  });

  // Back to an earlier step, with the reason why.
  app.post("/api/features/:id/reopen", signed, (request: Request, response: SignedResponse): void => {
    const id: string = String(request.params.id);
    const body: ReopenRequest = reopenSchema.parse(request.body);
    reopenStep(database, id, body.step, body.reason, response.locals.user, today());
    response.json(getFeature(database, id));
  });

  // PRD 05: the analyst's cards for value ideation, waiting ones first.
  app.get("/api/features/:id/cards", (request: Request, response: Response): void => {
    response.json(listCards(database, String(request.params.id)));
  });

  // Every decision of the feature's journey, step by step.
  app.get("/api/features/:id/decisions", (request: Request, response: Response): void => {
    response.json(getDecisions(database, String(request.params.id)));
  });

  // What still blocks the feature's current step.
  app.get("/api/features/:id/step", (request: Request, response: Response): void => {
    response.json(checkCurrentStep(database, String(request.params.id)));
  });
}

// PRD 03: a feature's brief, one answer at a time, each save signed.
function addBriefRoutes(app: Express, database: DatabaseSync, signed: SignedInMiddleware, today: () => IsoDate): void {
  app.get("/api/features/:id/brief", (request: Request, response: Response): void => {
    response.json(getBrief(database, String(request.params.id)));
  });

  app.put("/api/features/:id/brief/:question", signed, (request: Request, response: SignedResponse): void => {
    const question: BriefQuestion = briefQuestionSchema.parse(request.params.question);
    const body: SaveAnswerRequest = saveAnswerSchema.parse(request.body);
    const id: string = String(request.params.id);
    response.json(saveBriefAnswer(database, id, question, body.text, response.locals.user, today()));
  });

  // What the feature aims to improve: up to three metrics, most important
  // first (decision log, 2026-11-30). Not under /brief/, where the next
  // part of the path is a question.
  app.put("/api/features/:id/targets", signed, (request: Request, response: SignedResponse): void => {
    const body: SaveTargetsRequest = saveTargetsSchema.parse(request.body);
    response.json(saveTargetMetrics(database, String(request.params.id), body.metrics, response.locals.user, today()));
  });

  // PRD 04: the feature's lever map, ranked by the model.
  app.get("/api/features/:id/levers", (request: Request, response: Response): void => {
    const months: number = monthsQuerySchema.parse(request.query.months);
    response.json(getLeverMap(database, String(request.params.id), months));
  });

  // R7, R9: what's still missing, and closing an accepted gap.
  app.get("/api/features/:id/missing", (request: Request, response: Response): void => {
    response.json(getMissing(database, String(request.params.id)));
  });

  // Apply what was found to the case: a new revision of the gap's
  // assumption, its evidence, and the gap closed with that analysis.
  app.post("/api/features/:id/gaps/:suggestionId/apply", signed, (request: Request, response: SignedResponse): void => {
    const suggestionId: number = idParamSchema.parse(request.params.suggestionId);
    const found: AppliedFinding = applyGapSchema.parse(request.body);
    response.json(applyGapToCase(database, String(request.params.id), suggestionId, found, response.locals.user, today()));
  });

  // A value driver the PM already sees, confirmed at once.
  app.post("/api/features/:id/drivers", signed, (request: Request, response: SignedResponse): void => {
    const body: AddDriverRequest = addDriverSchema.parse(request.body);
    const id: string = String(request.params.id);
    addDriver(database, id, body.lever, body.direction, body.why, response.locals.user, today());
    response.json(getLeverMap(database, id));
  });

  // The PM's own range for one of the product's key metrics (founder,
  // 2026-12-02).
  app.put("/api/features/:id/ranges/:lever", signed, (request: Request, response: SignedResponse): void => {
    const lever: LeverId = leverIdSchema.parse(request.params.lever);
    const body: SetRangeRequest = setRangeSchema.parse(request.body);
    const id: string = String(request.params.id);
    setRange(database, id, lever, body.low, body.high, body.why, response.locals.user, today());
    response.json(getLeverMap(database, id));
  });

  // ---- Value sizing, goals with evidence (PRD 05, section R) ----

  app.get("/api/features/:id/sizing", (request: Request, response: Response): void => {
    response.json(getSizing(database, String(request.params.id)));
  });

  // null while the case can't run yet: an expected state of the screen,
  // not an error (the MCP tool still says what's missing).
  app.get("/api/features/:id/sizing/results", (request: Request, response: Response): void => {
    const featureId: string = String(request.params.id);
    if (getSizing(database, featureId).missing.some((gap: SizingGap): boolean => RUN_GAPS.includes(gap.kind))) {
      response.json(null);
      return;
    }
    response.json(runSizing(database, featureId));
  });

  app.put("/api/features/:id/sizing/rollout", signed, (request: Request, response: SignedResponse): void => {
    const body: RolloutRequest = rolloutSchema.parse(request.body);
    response.json(setRollout(database, String(request.params.id), body, response.locals.user, today()));
  });

  app.put("/api/features/:id/sizing/goals/:lever", signed, (request: Request, response: SignedResponse): void => {
    const lever: LeverId = leverIdSchema.parse(request.params.lever);
    const body: GoalRequest = goalSchema.parse(request.body);
    response.json(setDriverGoal(database, String(request.params.id), lever, body, response.locals.user, today()));
  });

  app.put("/api/features/:id/sizing/goals/:lever/target", signed, (request: Request, response: SignedResponse): void => {
    const lever: LeverId = leverIdSchema.parse(request.params.lever);
    const body: TargetRequest = targetSchema.parse(request.body);
    response.json(setDriverTarget(database, String(request.params.id), lever, body, response.locals.user, today()));
  });

  app.put("/api/features/:id/sizing/goals/:lever/band-reason", signed, (request: Request, response: SignedResponse): void => {
    const lever: LeverId = leverIdSchema.parse(request.params.lever);
    const body: BandReasonRequest = bandReasonSchema.parse(request.body);
    response.json(setBandReason(database, String(request.params.id), lever, body.reason, response.locals.user, today()));
  });

  app.post("/api/features/:id/sizing/costs", signed, (request: Request, response: SignedResponse): void => {
    const body: CostRequest = costSchema.parse(request.body);
    response.json(setCostLine(database, String(request.params.id), { id: null, name: body.name, kind: body.kind, frame: body.frame, month: body.month, endMonth: body.endMonth, reason: body.reason }, response.locals.user, today()));
  });

  app.put("/api/features/:id/sizing/costs/:cost", signed, (request: Request, response: SignedResponse): void => {
    const body: CostRequest = costSchema.parse(request.body);
    const id: string = String(request.params.cost);
    response.json(setCostLine(database, String(request.params.id), { id: id, name: body.name, kind: body.kind, frame: body.frame, month: body.month, endMonth: body.endMonth, reason: body.reason }, response.locals.user, today()));
  });

  app.delete("/api/features/:id/sizing/costs/:cost", signed, (request: Request, response: SignedResponse): void => {
    const body: RemoveCostRequest = removeCostSchema.parse(request.body ?? {});
    response.json(removeCostLine(database, String(request.params.id), String(request.params.cost), body.reason, response.locals.user, today()));
  });

  app.put("/api/features/:id/sizing/values/:target/:factor", signed, (request: Request, response: SignedResponse): void => {
    const target: SizingTarget = sizingTargetSchema.parse(request.params.target);
    const body: FactorValuesRequest = factorValuesSchema.parse(request.body);
    response.json(setFactorValues(database, String(request.params.id), target, String(request.params.factor), body, response.locals.user, today()));
  });

  // A risk the PM already sees, straight onto the brief's list of risks.
  app.post("/api/features/:id/risks", signed, (request: Request, response: SignedResponse): void => {
    const body: AddRiskRequest = addRiskSchema.parse(request.body);
    response.json(addRisk(database, String(request.params.id), body.title, body.why, response.locals.user, today()));
  });

  app.post("/api/features/:id/gaps/:suggestionId/note", signed, (request: Request, response: SignedResponse): void => {
    const suggestionId: number = idParamSchema.parse(request.params.suggestionId);
    const body: NoteGapRequest = noteGapSchema.parse(request.body);
    const id: string = String(request.params.id);
    response.json(closeGapWithNote(database, id, suggestionId, body.finding, body.source, response.locals.user, today()));
  });

  app.post("/api/features/:id/gaps/:suggestionId/not-designed", signed, (request: Request, response: SignedResponse): void => {
    const suggestionId: number = idParamSchema.parse(request.params.suggestionId);
    response.json(answerNotDesigned(database, String(request.params.id), suggestionId, response.locals.user, today()));
  });
}

// PRD 05, R9: the company's valuation settings. The Head of Product sets
// them; the service checks who may.
function addValuationRoutes(app: Express, database: DatabaseSync, signed: SignedInMiddleware, today: () => IsoDate): void {
  app.get("/api/company/valuation", (request: Request, response: Response): void => {
    response.json(getCompanyValuation(database));
  });

  app.put("/api/company/valuation", signed, (request: Request, response: SignedResponse): void => {
    const body: ValuationChange = valuationSchema.parse(request.body);
    response.json(setCompanyValuation(database, body, response.locals.user, today()));
  });
}

// PRD 03, R4: screens and research files. Any signed-in user adds, captions,
// reorders and hides; anyone reads.
function addAttachmentRoutes(app: Express, database: DatabaseSync, signed: SignedInMiddleware, today: () => IsoDate): void {
  const rawFile: RequestHandler = express.raw({ type: "application/octet-stream", limit: "5mb" });

  app.post("/api/features/:id/attachments", signed, rawFile, (request: Request, response: SignedResponse): void => {
    const upload: NewUpload = uploadQuerySchema.parse(request.query);
    const id: string = String(request.params.id);
    const data: Uint8Array = uploadedBytes(request);
    response.status(201).json(addAttachment(database, id, upload, data, response.locals.user, today()));
  });

  app.get("/api/features/:id/attachments", (request: Request, response: Response): void => {
    response.json(getAttachments(database, String(request.params.id)));
  });

  // The file itself, shown in the browser (`inline`) rather than downloaded.
  // filename* carries a name with accents, percent-encoded as UTF-8.
  app.get("/api/attachments/:id/file", (request: Request, response: Response): void => {
    const file: AttachmentFile = getAttachmentFile(database, idParamSchema.parse(request.params.id));
    const charset: string = file.attachment.mediaType.startsWith("text/") ? "; charset=utf-8" : "";
    response.setHeader("Content-Type", file.attachment.mediaType + charset);
    response.setHeader("Content-Disposition", `inline; filename*=UTF-8''${encodeURIComponent(file.attachment.fileName)}`);
    response.send(Buffer.from(file.data));
  });

  app.patch("/api/attachments/:id", signed, (request: Request, response: SignedResponse): void => {
    const body: RetitleRequest = retitleSchema.parse(request.body);
    response.json(retitleAttachment(database, idParamSchema.parse(request.params.id), body.title));
  });

  app.post("/api/attachments/:id/move", signed, (request: Request, response: SignedResponse): void => {
    const body: MoveAttachmentRequest = moveAttachmentSchema.parse(request.body);
    response.json(moveAttachment(database, idParamSchema.parse(request.params.id), body.direction));
  });

  app.post("/api/attachments/:id/hide", signed, (request: Request, response: SignedResponse): void => {
    response.json(hideAttachment(database, idParamSchema.parse(request.params.id), response.locals.user, today()));
  });
}

function uploadedBytes(request: Request): Uint8Array {
  const body: unknown = request.body;
  if (!Buffer.isBuffer(body) || body.length === 0) {
    throw new ValidationError("Send the file as the request body (application/octet-stream)");
  }
  return body;
}

const XLSX_TYPE: string = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

// F16: export, downloadable templates and uploads. Uploads arrive as the
// file's raw bytes (Content-Type: application/octet-stream).
function addExcelRoutes(app: Express, database: DatabaseSync, signed: SignedInMiddleware, today: () => IsoDate): void {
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

  app.post("/api/initiatives/:id/import/assumptions", signed, rawFile, async (request: Request, response: SignedResponse): Promise<void> => {
    const by: string = response.locals.user.name;
    const rows: ImportedAssumption[] = await parseAssumptionsImport(uploadedFile(request));
    const count: number = importAssumptions(database, String(request.params.id), rows, by, today());
    response.json({ imported: count });
  });

  app.post("/api/initiatives/:id/import/actuals", signed, rawFile, async (request: Request, response: SignedResponse): Promise<void> => {
    const by: string = response.locals.user.name;
    const entries: ActualEntry[] = await parseActualsImport(uploadedFile(request));
    recordActuals(database, String(request.params.id), entries, by, today());
    response.json({ imported: entries.length });
  });
}

// ?period=month|quarter|ltm|year; LTM when absent or unknown.
function periodKindOf(request: Request): PeriodKind {
  const text: unknown = request.query.period;
  const found: PeriodKind | undefined = PERIOD_KINDS.find((kind: PeriodKind): boolean => kind === text);
  return found ?? "ltm";
}

function selectionsOf(request: Request): FeatureSelection[] {
  const text: unknown = request.query.features;
  return typeof text === "string" ? parseSelections(text) : [];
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
  if (error instanceof UnauthorizedError) {
    return 401;
  }
  if (error instanceof ForbiddenError) {
    return 403;
  }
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
  if (isTooLarge(error)) {
    return 413;
  }
  return 500;
}

function messageFor(error: unknown): string {
  if (error instanceof ZodError) {
    return "The request doesn't have the expected shape";
  }
  if (isTooLarge(error)) {
    return "The file is larger than 5 MB";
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

// express.raw() refuses a body past its limit before any route runs, with
// an error whose `type` is "entity.too.large". It isn't one of our classes,
// so we recognise it by that field.
function isTooLarge(error: unknown): boolean {
  return typeof error === "object" && error !== null && "type" in error && error.type === "entity.too.large";
}

type GoalDecision = (database: DatabaseSync, goalId: number, by: User, today: IsoDate) => GoalsSetup;

const GOAL_DECISIONS: Record<string, GoalDecision | undefined> = {
  accept: acceptGoal,
  dismiss: dismissGoal,
  retire: retireGoal,
  main: setMainGoal,
};
