import type { LaunchPlanView } from "../../src/service/launch-plan-service.ts";
import type { ForecastStatus } from "../../src/domain/forecast.ts";
import type { FeatureOverview } from "../../src/service/feature-overview-service.ts";
import type { LineProposal, PnlLine } from "../../src/domain/pnl-lines.ts";
import type { ProductLines } from "../../src/service/pnl-line-service.ts";
import type { FeatureLanding, LandingChoice } from "../../src/service/feature-landing-service.ts";
import type { ProductPnl, ProductsOverview } from "../../src/service/product-overview-service.ts";
import type { FieldIssue } from "../../src/api/app.ts";
import type { AddEvidenceRequest } from "../../src/api/requests.ts";
import type { Assumption, AssumptionKey, Confidence, ScenarioValues } from "../../src/domain/assumption.ts";
import type { Attachment, AttachmentKind } from "../../src/domain/attachment.ts";
import type { CompanySetupView } from "../../src/service/company-setup-service.ts";
import type { Brief, BriefQuestion } from "../../src/domain/brief.ts";
import type { DecisionEntry, StepCheck } from "../../src/domain/journey.ts";
import type { LeverDirection, LeverId } from "../../src/domain/levers.ts";
import type { MissingList } from "../../src/domain/missing.ts";
import type { ImplementationStep, MetricCardName, Product, ProductDetails, ProductKind, User, UserRole } from "../../src/domain/portfolio.ts";
import type { Suggestion, SuggestionStatus } from "../../src/domain/suggestion.ts";
import type { MoveDirection } from "../../src/service/attachment-service.ts";
import type { AppliedFinding } from "../../src/service/missing-service.ts";
import type { AnalystCard } from "../../src/service/card-service.ts";
import type { AssumptionChange, CaseResults, CaseView } from "../../src/service/case-service.ts";
import type { LeverMap } from "../../src/service/lever-map-service.ts";
import type { CostKind, Frame, SizingTarget } from "../../src/domain/sizing.ts";
import type { AnalystRun } from "../../src/agent/analyst-runner.ts";
import type { PitchView } from "../../src/service/pitch-service.ts";
import type { SizingResults, SizingView } from "../../src/service/sizing-service.ts";
import type { ProductMetrics } from "../../src/service/metrics-service.ts";
import type { ValuationChange, ValuationHistory } from "../../src/service/valuation-service.ts";
import type { FeatureView, NewFeature, Portfolio, ProductSummary } from "../../src/service/portfolio-service.ts";
import type { CompanyGoalsView, FeatureGoals } from "../../src/service/company-goals-service.ts";
import { savedUserId } from "./session.ts";
import type { Wire } from "./wire.ts";

import type { PeriodKind } from "../../src/model/company/financials.ts";
import type {
  CompanyBurnView,
  CompanyOverview,
  CompanyStatementsView,
  CompanyValueView,
  FeatureSelection,
  ProFormaView,
} from "../../src/service/company-financials-service.ts";
// Every call the web app makes to the API (src/api/app.ts), in one place.

export class ApiError extends Error {
  status: number;
  issues: FieldIssue[];

  constructor(message: string, status: number, issues: FieldIssue[]) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.issues = issues;
  }
}

// The header that tells the API who is signed in (src/api/signed-in.ts).
// Sent on every request; the API only requires it on changes.
const USER_HEADER: string = "X-User-Id";

// The one place where JSON from the server gets a type without being checked
// field by field. It's our own server, and the server checked everything on
// the way in, so the browser trusts its answers. Data typed by a *person*
// (forms) is still checked by the server before it's saved.
async function call<T>(method: string, path: string, body: unknown): Promise<Wire<T>> {
  const response: Response = await fetch(path, {
    method: method,
    headers: { "Content-Type": "application/json", [USER_HEADER]: savedUserId() },
    body: body === undefined ? null : JSON.stringify(body),
  });
  const json: unknown = await response.json();
  if (!response.ok) {
    throw toApiError(json, response.status);
  }
  return json as Wire<T>;
}

// Error bodies are read defensively: a proxy or a crash could send anything.
function toApiError(json: unknown, status: number): ApiError {
  if (typeof json === "object" && json !== null && "error" in json && typeof json.error === "string") {
    const issues: unknown = "issues" in json ? json.issues : [];
    return new ApiError(json.error, status, toFieldIssues(issues));
  }
  return new ApiError(`HTTP ${status}`, status, []);
}

function toFieldIssues(value: unknown): FieldIssue[] {
  const issues: FieldIssue[] = [];
  // Array.isArray would type the items as `any`; each one is checked instead.
  if (!(value instanceof Array)) {
    return issues;
  }
  for (const item of value as unknown[]) {
    if (typeof item === "object" && item !== null && "path" in item && "message" in item) {
      issues.push({ path: String(item.path), message: String(item.message) });
    }
  }
  return issues;
}

// ---- Users (PRD 01, R15) ----

export function fetchUsers(): Promise<Wire<User[]>> {
  return call<User[]>("GET", "/api/users", undefined);
}

export function addUser(name: string, role: UserRole): Promise<Wire<User>> {
  return call<User>("POST", "/api/users", { name: name, role: role });
}

export function removeUser(userId: string): Promise<Wire<User>> {
  return call<User>("DELETE", `/api/users/${encodeURIComponent(userId)}`, undefined);
}

// ---- Company, products and features (PRD 01, R2 to R4) ----

export function fetchPortfolio(): Promise<Wire<Portfolio>> {
  return call<Portfolio>("GET", "/api/portfolio", undefined);
}

function productUrl(productId: string): string {
  return `/api/products/${encodeURIComponent(productId)}`;
}

export function fetchProduct(productId: string): Promise<Wire<ProductSummary>> {
  return call<ProductSummary>("GET", productUrl(productId), undefined);
}

export function fetchLaunchPlan(productId: string): Promise<Wire<LaunchPlanView>> {
  return call<LaunchPlanView>("GET", `${productUrl(productId)}/launch-plan`, undefined);
}

export function setLaunchPlanValue(productId: string, lever: LeverId, value: string, source: string, confidence: Confidence): Promise<Wire<LaunchPlanView>> {
  return call<LaunchPlanView>("PUT", `${productUrl(productId)}/launch-plan/${encodeURIComponent(lever)}`, { value: value, source: source, confidence: confidence });
}

export function fetchProductMetrics(productId: string): Promise<Wire<ProductMetrics>> {
  return call<ProductMetrics>("GET", `${productUrl(productId)}/metrics`, undefined);
}

// kind: sold today, or not yet (PRD 08).
export function addProduct(details: ProductDetails, kind: ProductKind): Promise<Wire<Product>> {
  return call<Product>("POST", "/api/products", { name: details.name, description: details.description, kind: kind });
}

export function renameProduct(productId: string, details: ProductDetails): Promise<Wire<Product>> {
  return call<Product>("PATCH", productUrl(productId), details);
}

export function addFeature(productId: string, feature: NewFeature): Promise<Wire<FeatureView>> {
  return call<FeatureView>("POST", `${productUrl(productId)}/features`, feature);
}

export function fetchFeature(featureId: string): Promise<Wire<FeatureView>> {
  return call<FeatureView>("GET", `/api/features/${encodeURIComponent(featureId)}`, undefined);
}

// R16: the next step of the journey, signed by the user. The API refuses
// while the current step isn't finished (decision log, 2026-11-20).
export function advanceFeature(featureId: string): Promise<Wire<FeatureView>> {
  return call<FeatureView>("POST", `/api/features/${encodeURIComponent(featureId)}/status`, { direction: "next" });
}

// Back to an earlier step, saying why (decision log, 2026-11-20).
export function reopenStep(featureId: string, step: ImplementationStep, reason: string): Promise<Wire<FeatureView>> {
  return call<FeatureView>("POST", `/api/features/${encodeURIComponent(featureId)}/reopen`, { step: step, reason: reason });
}

// Every decision of the feature's journey, step by step.
export function fetchDecisions(featureId: string): Promise<Wire<DecisionEntry[]>> {
  return call<DecisionEntry[]>("GET", `/api/features/${encodeURIComponent(featureId)}/decisions`, undefined);
}

// What still blocks the feature's current step.
export function fetchStepCheck(featureId: string): Promise<Wire<StepCheck>> {
  return call<StepCheck>("GET", `/api/features/${encodeURIComponent(featureId)}/step`, undefined);
}

// ---- The brief (PRD 03) ----

function featureUrl(featureId: string): string {
  return `/api/features/${encodeURIComponent(featureId)}`;
}

export function fetchBrief(featureId: string): Promise<Wire<Brief>> {
  return call<Brief>("GET", `${featureUrl(featureId)}/brief`, undefined);
}

export function saveBriefAnswer(featureId: string, question: BriefQuestion, text: string): Promise<Wire<Brief>> {
  return call<Brief>("PUT", `${featureUrl(featureId)}/brief/${question}`, { text: text });
}

// What the feature aims to improve, most important first (decision log,
// 2026-11-30).
export function saveTargets(featureId: string, metrics: MetricCardName[]): Promise<Wire<Brief>> {
  return call<Brief>("PUT", `${featureUrl(featureId)}/targets`, { metrics: metrics });
}

// PRD 04: the feature's lever map, ranked by the model.
// Totals added up over 6, 12, 24 or 36 months (decision log, 2026-12-02).
export function fetchLeverMap(featureId: string, months: number): Promise<Wire<LeverMap>> {
  return call<LeverMap>("GET", `${featureUrl(featureId)}/levers?months=${months}`, undefined);
}

// A value driver the PM already sees, confirmed at once (decision log,
// 2026-11-30).
export function addDriver(featureId: string, lever: LeverId, direction: LeverDirection, why: string): Promise<Wire<LeverMap>> {
  return call<LeverMap>("POST", `${featureUrl(featureId)}/drivers`, { lever: lever, direction: direction, why: why });
}

// The PM's own range for a key metric, in the model's units (founder,
// 2026-12-02).
export function setRange(featureId: string, lever: LeverId, low: string, high: string, why: string): Promise<Wire<LeverMap>> {
  return call<LeverMap>("PUT", `${featureUrl(featureId)}/ranges/${lever}`, { low: low, high: high, why: why });
}

// R7, R9: what's still missing.
export function fetchMissing(featureId: string): Promise<Wire<MissingList>> {
  return call<MissingList>("GET", `${featureUrl(featureId)}/missing`, undefined);
}

// "Apply to the case": the gap's assumption gets the new values, the
// finding becomes its evidence, and the gap closes with that analysis.
export function applyGapToCase(featureId: string, suggestionId: number, found: Wire<AppliedFinding>): Promise<Wire<MissingList>> {
  return call<MissingList>("POST", `${featureUrl(featureId)}/gaps/${suggestionId}/apply`, found);
}

// A risk the PM already sees (decision log, 2026-11-30).
export function addRisk(featureId: string, title: string, why: string): Promise<Wire<MissingList>> {
  return call<MissingList>("POST", `${featureUrl(featureId)}/risks`, { title: title, why: why });
}

// "Close with a note": what was found, in words.
export function closeGapWithNote(featureId: string, suggestionId: number, finding: string, source: string): Promise<Wire<MissingList>> {
  return call<MissingList>("POST", `${featureUrl(featureId)}/gaps/${suggestionId}/note`, { finding: finding, source: source });
}

export function answerNotDesigned(featureId: string, suggestionId: number): Promise<Wire<MissingList>> {
  return call<MissingList>("POST", `${featureUrl(featureId)}/gaps/${suggestionId}/not-designed`, {});
}

// R4: screens and research files.
export function fetchAttachments(featureId: string): Promise<Wire<Attachment[]>> {
  return call<Attachment[]>("GET", `${featureUrl(featureId)}/attachments`, undefined);
}

// The file itself: a plain URL, so an <img> or a link can load it.
export function attachmentFileUrl(attachmentId: number): string {
  return `/api/attachments/${attachmentId}/file`;
}

// The raw bytes go in the body; what they are goes in the query string.
export async function uploadAttachment(featureId: string, kind: AttachmentKind, file: File, title: string): Promise<Wire<Attachment>> {
  const query: URLSearchParams = new URLSearchParams({ kind: kind, fileName: file.name, title: title });
  const response: Response = await fetch(`${featureUrl(featureId)}/attachments?${query.toString()}`, {
    method: "POST",
    headers: { "Content-Type": "application/octet-stream", [USER_HEADER]: savedUserId() },
    body: file,
  });
  const json: unknown = await response.json();
  if (!response.ok) {
    throw toApiError(json, response.status);
  }
  return json as Wire<Attachment>;
}

export function retitleAttachment(attachmentId: number, title: string): Promise<Wire<Attachment>> {
  return call<Attachment>("PATCH", `/api/attachments/${attachmentId}`, { title: title });
}

export function moveAttachment(attachmentId: number, direction: MoveDirection): Promise<Wire<Attachment[]>> {
  return call<Attachment[]>("POST", `/api/attachments/${attachmentId}/move`, { direction: direction });
}

export function hideAttachment(attachmentId: number): Promise<Wire<Attachment>> {
  return call<Attachment>("POST", `/api/attachments/${attachmentId}/hide`, {});
}

// ---- Cases ----

function caseUrl(initiativeId: string): string {
  return `/api/initiatives/${encodeURIComponent(initiativeId)}`;
}

export function fetchCase(initiativeId: string): Promise<Wire<CaseView>> {
  return call<CaseView>("GET", caseUrl(initiativeId), undefined);
}

export function fetchResults(initiativeId: string): Promise<Wire<CaseResults>> {
  return call<CaseResults>("GET", `${caseUrl(initiativeId)}/results`, undefined);
}

export function saveEvidence(
  initiativeId: string,
  key: AssumptionKey,
  request: AddEvidenceRequest,
): Promise<Wire<Assumption>> {
  return call<Assumption>("POST", `${caseUrl(initiativeId)}/assumptions/${key}/evidence`, request);
}

export function fetchSuggestions(initiativeId: string, status: SuggestionStatus): Promise<Wire<Suggestion[]>> {
  return call<Suggestion[]>("GET", `${caseUrl(initiativeId)}/suggestions?status=${status}`, undefined);
}

export function acceptSuggestion(suggestionId: number, owner: string): Promise<Wire<Suggestion>> {
  return call<Suggestion>("POST", `/api/suggestions/${suggestionId}/accept`, { owner: owner });
}

export function rejectSuggestion(suggestionId: number): Promise<Wire<Suggestion>> {
  return call<Suggestion>("POST", `/api/suggestions/${suggestionId}/reject`, {});
}

// ---- Value ideation (PRD 05) ----

export function fetchCards(featureId: string): Promise<Wire<AnalystCard[]>> {
  return call<AnalystCard[]>("GET", `/api/features/${encodeURIComponent(featureId)}/cards`, undefined);
}

// R4: adopt a benchmark with the PM's own values.
export function adaptSuggestion(suggestionId: number, owner: string, values: Wire<ScenarioValues>): Promise<Wire<Suggestion>> {
  return call<Suggestion>("POST", `/api/suggestions/${suggestionId}/adapt`, { owner: owner, values: values });
}

// R6: keep an explored value, with a reason. A new revision; the old one
// stays in the history.
export function keepValue(initiativeId: string, key: AssumptionKey, change: Wire<AssumptionChange>): Promise<Wire<Assumption>> {
  return call<Assumption>("PUT", `${caseUrl(initiativeId)}/assumptions/${key}`, { change: change });
}

// R9: the company's valuation settings.
export function fetchValuation(): Promise<Wire<ValuationHistory>> {
  return call<ValuationHistory>("GET", "/api/company/valuation", undefined);
}

export function setValuation(change: Wire<ValuationChange>): Promise<Wire<ValuationHistory>> {
  return call<ValuationHistory>("PUT", "/api/company/valuation", change);
}

export interface ImportResult {
  imported: number;
}

// Sends a file's raw bytes; the server reads it with exceljs.
async function upload(path: string, file: File): Promise<ImportResult> {
  const response: Response = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/octet-stream", [USER_HEADER]: savedUserId() },
    body: file,
  });
  const json: unknown = await response.json();
  if (!response.ok) {
    throw toApiError(json, response.status);
  }
  return json as ImportResult;
}

// ---- Value sizing, goals with evidence (PRD 05, section R) ----

export function fetchSizing(featureId: string): Promise<Wire<SizingView>> {
  return call<SizingView>("GET", `${featureUrl(featureId)}/sizing`, undefined);
}

// null while the case can't run yet.
export function fetchSizingResults(featureId: string): Promise<Wire<SizingResults> | null> {
  return call<SizingResults | null>("GET", `${featureUrl(featureId)}/sizing/results`, undefined);
}

export function saveRollout(featureId: string, launchMonth: number, adoptionMonths: number, reason: string): Promise<Wire<SizingView>> {
  return call<SizingView>("PUT", `${featureUrl(featureId)}/sizing/rollout`, { launchMonth: launchMonth, adoptionMonths: adoptionMonths, reason: reason });
}

// frame null: back to the default (reach × effect).
export function saveGoal(featureId: string, lever: LeverId, frame: Frame | null, settleMonths: number | null, reason: string): Promise<Wire<SizingView>> {
  return call<SizingView>("PUT", `${featureUrl(featureId)}/sizing/goals/${lever}`, { frame: frame, settleMonths: settleMonths, reason: reason });
}

export function saveBandReason(featureId: string, lever: LeverId, reason: string): Promise<Wire<SizingView>> {
  return call<SizingView>("PUT", `${featureUrl(featureId)}/sizing/goals/${lever}/band-reason`, { reason: reason });
}

export interface CostBody {
  name: string;
  kind: CostKind;
  frame: Frame;
  month: number | null;
  endMonth: number | null;
  reason: string;
}

export function addCost(featureId: string, cost: CostBody): Promise<Wire<SizingView>> {
  return call<SizingView>("POST", `${featureUrl(featureId)}/sizing/costs`, cost);
}

export function removeCost(featureId: string, costId: string, reason: string): Promise<Wire<SizingView>> {
  return call<SizingView>("DELETE", `${featureUrl(featureId)}/sizing/costs/${encodeURIComponent(costId)}`, { reason: reason });
}

export function saveFactorValues(
  featureId: string,
  target: SizingTarget,
  factorId: string,
  values: Wire<ScenarioValues>,
  confidence: Confidence,
  reason: string,
  cites: number[],
): Promise<Wire<SizingView>> {
  const key: string = target.kind === "driver" ? `driver:${target.lever}` : `cost:${target.id}`;
  return call<SizingView>("PUT", `${featureUrl(featureId)}/sizing/values/${encodeURIComponent(key)}/${encodeURIComponent(factorId)}`, {
    values: values,
    confidence: confidence,
    reason: reason,
    cites: cites,
  });
}

// Keep the analyst's value sizing draft, with the values the PM typed over
// it (each: where it hangs, which factor, the three values).
export function keepDraft(
  suggestionId: number,
  owner: string,
  overrides: { target: SizingTarget; factorId: string; values: Wire<ScenarioValues> }[],
  skippedCosts: number[],
): Promise<Wire<Suggestion>> {
  return call<Suggestion>("POST", `/api/suggestions/${suggestionId}/keep-draft`, { owner: owner, overrides: overrides, skippedCosts: skippedCosts });
}

// The PM sets the target the feature commits to for one driver.
export function saveTarget(featureId: string, lever: LeverId, value: string, byMonth: number): Promise<Wire<SizingView>> {
  return call<SizingView>("PUT", `${featureUrl(featureId)}/sizing/goals/${lever}/target`, { value: value, byMonth: byMonth });
}

// The analyst started by the app (founder, 2026-12-02): its runs, and
// asking it something (null: the first pass again).
export interface AnalystRuns {
  available: boolean;
  runs: AnalystRun[];
}

export function fetchAnalyst(featureId: string): Promise<Wire<AnalystRuns>> {
  return call<AnalystRuns>("GET", `${featureUrl(featureId)}/analyst`, undefined);
}

export function askAnalyst(featureId: string, question: string | null): Promise<Wire<AnalystRuns>> {
  return call<AnalystRuns>("POST", `${featureUrl(featureId)}/analyst`, { question: question });
}

// ---- The pitch (PRD 06) ----

export function fetchPitch(featureId: string): Promise<Wire<PitchView>> {
  return call<PitchView>("GET", `${featureUrl(featureId)}/pitch`, undefined);
}

// Products › All products and a product's own P&L (founder, 2026-12-04).
export function fetchProductsOverview(): Promise<Wire<ProductsOverview>> {
  return call<ProductsOverview>("GET", "/api/products-overview", undefined);
}

export function fetchProductPnl(productId: string): Promise<Wire<ProductPnl>> {
  return call<ProductPnl>("GET", `/api/products/${encodeURIComponent(productId)}/pnl`, undefined);
}

// A product's own P&L lines (founder, 2026-12-04): the product team
// proposes, Finance accepts or declines.
export function fetchProductLines(productId: string): Promise<Wire<ProductLines>> {
  return call<ProductLines>("GET", `/api/products/${encodeURIComponent(productId)}/lines`, undefined);
}

export function fetchAllLines(): Promise<Wire<PnlLine[]>> {
  return call<PnlLine[]>("GET", "/api/pnl-lines", undefined);
}

export function proposeLine(productId: string, proposal: LineProposal): Promise<Wire<ProductLines>> {
  return call<ProductLines>("POST", `/api/products/${encodeURIComponent(productId)}/lines`, proposal);
}

export function acceptLine(lineId: string): Promise<Wire<ProductLines>> {
  return call<ProductLines>("POST", `/api/pnl-lines/${encodeURIComponent(lineId)}/accept`, {});
}

export function declineLine(lineId: string, note: string): Promise<Wire<ProductLines>> {
  return call<ProductLines>("POST", `/api/pnl-lines/${encodeURIComponent(lineId)}/decline`, { note: note });
}

// Where a feature's money lands on its product's P&L (founder,
// 2026-12-04, "4B").
export function fetchLanding(featureId: string): Promise<Wire<FeatureLanding>> {
  return call<FeatureLanding>("GET", `/api/features/${encodeURIComponent(featureId)}/landing`, undefined);
}

export function saveLanding(featureId: string, choice: LandingChoice): Promise<Wire<FeatureLanding>> {
  return call<FeatureLanding>("POST", `/api/features/${encodeURIComponent(featureId)}/landing`, choice);
}

// Features › All features: in analysis and analyzed, by product.
export function fetchFeatureOverview(): Promise<Wire<FeatureOverview>> {
  return call<FeatureOverview>("GET", "/api/features-overview", undefined);
}

// The company forecast (founder, 2026-12-04).
export function fetchForecast(featureId: string): Promise<Wire<ForecastStatus>> {
  return call<ForecastStatus>("GET", `${featureUrl(featureId)}/forecast`, undefined);
}

export function addToForecast(featureId: string): Promise<Wire<ForecastStatus>> {
  return call<ForecastStatus>("POST", `${featureUrl(featureId)}/forecast/add`, {});
}

export function removeFromForecast(featureId: string): Promise<Wire<ForecastStatus>> {
  return call<ForecastStatus>("POST", `${featureUrl(featureId)}/forecast/remove`, {});
}

export function freezePitch(featureId: string): Promise<Wire<PitchView>> {
  return call<PitchView>("POST", `${featureUrl(featureId)}/pitch/freeze`, {});
}

// A plain link: the browser downloads the workbook (live, or a frozen
// version).
export function pitchWorkbookUrl(featureId: string, version: number | null, language: string): string {
  const query: string = version === null ? `language=${language}` : `version=${version}&language=${language}`;
  return `${featureUrl(featureId)}/pitch/workbook?${query}`;
}

// ---- Company setup (PRD 02) ----

// ---- The company's financials (PRD 02, R10 to R12) ----

export function fetchCompanyOverview(): Promise<Wire<CompanyOverview>> {
  return call<CompanyOverview>("GET", "/api/company/overview", undefined);
}

export function fetchCompanyStatements(kind: PeriodKind): Promise<Wire<CompanyStatementsView>> {
  return call<CompanyStatementsView>("GET", `/api/company/statements?period=${kind}`, undefined);
}

export function fetchCompanyBurn(): Promise<Wire<CompanyBurnView>> {
  return call<CompanyBurnView>("GET", "/api/company/burn", undefined);
}

export function fetchProForma(selections: FeatureSelection[], kind: PeriodKind): Promise<Wire<ProFormaView>> {
  const query: URLSearchParams = new URLSearchParams({ period: kind, features: selectionsText(selections) });
  return call<ProFormaView>("GET", `/api/company/pro-forma?${query.toString()}`, undefined);
}

// A plain link: the browser downloads the pro forma as on screen.
export function proFormaWorkbookUrl(selections: FeatureSelection[], kind: PeriodKind, language: string): string {
  const query: URLSearchParams = new URLSearchParams({ period: kind, features: selectionsText(selections), language: language });
  return `/api/company/pro-forma/workbook?${query.toString()}`;
}

export function fetchCompanyValue(selections: FeatureSelection[]): Promise<Wire<CompanyValueView>> {
  const query: URLSearchParams = new URLSearchParams({ features: selectionsText(selections) });
  return call<CompanyValueView>("GET", `/api/company/value?${query.toString()}`, undefined);
}

// [{ featureId: "pix", scenario: "base" }] → "pix:base", as the API reads it.
export function selectionsText(selections: FeatureSelection[]): string {
  const parts: string[] = [];
  for (const selection of selections) {
    parts.push(`${selection.featureId}:${selection.scenario}`);
  }
  return parts.join(",");
}

export function fetchCompanySetup(): Promise<Wire<CompanySetupView>> {
  return call<CompanySetupView>("GET", "/api/company/setup", undefined);
}

export function statementsTemplateUrl(language: string): string {
  return `/api/company/setup/template?language=${language}`;
}

// The workbook's raw bytes go in the body, its name in the query string.
export async function uploadCompanyStatements(file: File): Promise<Wire<CompanySetupView>> {
  const query: URLSearchParams = new URLSearchParams({ name: file.name });
  const response: Response = await fetch(`/api/company/setup/statements?${query.toString()}`, {
    method: "POST",
    headers: { "Content-Type": "application/octet-stream", [USER_HEADER]: savedUserId() },
    body: file,
  });
  const json: unknown = await response.json();
  if (!response.ok) {
    throw toApiError(json, response.status);
  }
  return json as Wire<CompanySetupView>;
}

export function signCompanyProfile(): Promise<Wire<CompanySetupView>> {
  return call<CompanySetupView>("POST", "/api/company/setup/sign", {});
}


// ---- The company's goals (founder, 2026-12-04) ----

export interface CompanyGoalsResponse extends CompanyGoalsView {
  analyst: AnalystRuns;
}

export type GoalDecisionName = "accept" | "dismiss" | "retire" | "main";

export function fetchCompanyGoals(selections: FeatureSelection[]): Promise<Wire<CompanyGoalsResponse>> {
  const query: URLSearchParams = new URLSearchParams({ features: selectionsText(selections) });
  return call<CompanyGoalsResponse>("GET", `/api/company/goals?${query.toString()}`, undefined);
}

export function writeCompanyGoals(text: string): Promise<Wire<CompanyGoalsResponse>> {
  return call<CompanyGoalsResponse>("POST", "/api/company/goals/statement", { text: text });
}

export function translateCompanyGoals(): Promise<Wire<CompanyGoalsResponse>> {
  return call<CompanyGoalsResponse>("POST", "/api/company/goals/analyst", {});
}

export function decideCompanyGoal(goalId: number, decision: GoalDecisionName): Promise<Wire<CompanyGoalsResponse>> {
  return call<CompanyGoalsResponse>("POST", `/api/company/goals/${goalId}/${decision}`, {});
}

export function fetchFeatureGoals(featureId: string): Promise<Wire<FeatureGoals>> {
  return call<FeatureGoals>("GET", `${featureUrl(featureId)}/goals`, undefined);
}

export function reviewFeatureGoal(featureId: string, goalId: number, text: string): Promise<Wire<FeatureGoals>> {
  return call<FeatureGoals>("POST", `${featureUrl(featureId)}/goals/${goalId}/review`, { text: text });
}
