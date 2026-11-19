import type { FieldIssue } from "../../src/api/app.ts";
import type {
  AddEvidenceRequest,
  ChangeAssumptionRequest,
  FreezeRequest,
  RecordActualsRequest,
} from "../../src/api/requests.ts";
import type { Assumption, AssumptionKey } from "../../src/domain/assumption.ts";
import type { Attachment, AttachmentKind } from "../../src/domain/attachment.ts";
import type { CompanyBar, FeatureBar } from "../../src/domain/bar.ts";
import type { Brief, BriefQuestion } from "../../src/domain/brief.ts";
import type { Initiative } from "../../src/domain/initiative.ts";
import type { MissingList } from "../../src/domain/missing.ts";
import type { Product, ProductDetails, User, UserRole } from "../../src/domain/portfolio.ts";
import type { Insight, Suggestion, SuggestionStatus } from "../../src/domain/suggestion.ts";
import type { ActualEntry, Variance } from "../../src/model/actuals.ts";
import type { MoveDirection } from "../../src/service/attachment-service.ts";
import type { AppliedFinding } from "../../src/service/missing-service.ts";
import type { CaseResults, CaseView } from "../../src/service/case-service.ts";
import type { LeverMap } from "../../src/service/lever-map-service.ts";
import type { ProductMetrics } from "../../src/service/metrics-service.ts";
import type { FeatureView, NewFeature, Portfolio, ProductSummary } from "../../src/service/portfolio-service.ts";
import type { StoredFrozenVersion } from "../../src/storage/versions.ts";
import { savedUserId } from "./session.ts";
import type { Wire } from "./wire.ts";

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

export function fetchProductMetrics(productId: string): Promise<Wire<ProductMetrics>> {
  return call<ProductMetrics>("GET", `${productUrl(productId)}/metrics`, undefined);
}

export function addProduct(details: ProductDetails): Promise<Wire<Product>> {
  return call<Product>("POST", "/api/products", details);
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

// R16: one step along the journey, signed by the user.
export function moveFeature(featureId: string, direction: "next" | "previous"): Promise<Wire<FeatureView>> {
  return call<FeatureView>("POST", `/api/features/${encodeURIComponent(featureId)}/status`, { direction: direction });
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

// R10: the bar.
export function fetchCompanyBar(): Promise<Wire<CompanyBar | null>> {
  return call<CompanyBar | null>("GET", "/api/company/bar", undefined);
}

export function setCompanyBar(paybackMonths: number): Promise<Wire<CompanyBar>> {
  return call<CompanyBar>("PUT", "/api/company/bar", { paybackMonths: paybackMonths });
}

export function fetchFeatureBar(featureId: string): Promise<Wire<FeatureBar>> {
  return call<FeatureBar>("GET", `${featureUrl(featureId)}/bar`, undefined);
}

export function setBarEstimate(featureId: string, paybackMonths: number): Promise<Wire<FeatureBar>> {
  return call<FeatureBar>("PUT", `${featureUrl(featureId)}/bar/estimate`, { paybackMonths: paybackMonths });
}

// PRD 04: the feature's lever map, ranked by the model.
export function fetchLeverMap(featureId: string): Promise<Wire<LeverMap>> {
  return call<LeverMap>("GET", `${featureUrl(featureId)}/levers`, undefined);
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

export function fetchInitiatives(): Promise<Wire<Initiative[]>> {
  return call<Initiative[]>("GET", "/api/initiatives", undefined);
}

export function fetchCase(initiativeId: string): Promise<Wire<CaseView>> {
  return call<CaseView>("GET", caseUrl(initiativeId), undefined);
}

export function fetchResults(initiativeId: string): Promise<Wire<CaseResults>> {
  return call<CaseResults>("GET", `${caseUrl(initiativeId)}/results`, undefined);
}

export function saveAssumption(
  initiativeId: string,
  key: AssumptionKey,
  request: Wire<ChangeAssumptionRequest>,
): Promise<Wire<Assumption>> {
  return call<Assumption>("PUT", `${caseUrl(initiativeId)}/assumptions/${key}`, request);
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

export function fetchInsights(initiativeId: string): Promise<Wire<Insight[]>> {
  return call<Insight[]>("GET", `${caseUrl(initiativeId)}/insights`, undefined);
}

export function fetchVersions(initiativeId: string): Promise<Wire<StoredFrozenVersion[]>> {
  return call<StoredFrozenVersion[]>("GET", `${caseUrl(initiativeId)}/versions`, undefined);
}

export function freezeVersion(initiativeId: string, request: FreezeRequest): Promise<Wire<StoredFrozenVersion>> {
  return call<StoredFrozenVersion>("POST", `${caseUrl(initiativeId)}/versions`, request);
}

export function fetchActuals(initiativeId: string): Promise<Wire<ActualEntry[]>> {
  return call<ActualEntry[]>("GET", `${caseUrl(initiativeId)}/actuals`, undefined);
}

export function saveActuals(initiativeId: string, request: Wire<RecordActualsRequest>): Promise<Wire<ActualEntry[]>> {
  return call<ActualEntry[]>("POST", `${caseUrl(initiativeId)}/actuals`, request);
}

export function fetchComparison(versionId: number): Promise<Wire<Variance[]>> {
  return call<Variance[]>("GET", `/api/versions/${versionId}/comparison`, undefined);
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

export function importAssumptionsFile(initiativeId: string, file: File): Promise<ImportResult> {
  return upload(`${caseUrl(initiativeId)}/import/assumptions`, file);
}

export function importActualsFile(initiativeId: string, file: File): Promise<ImportResult> {
  return upload(`${caseUrl(initiativeId)}/import/actuals`, file);
}

// Links the browser downloads directly (Excel export and templates).
export function excelUrl(initiativeId: string, file: "export" | "assumptions-template" | "actuals-template", language: string): string {
  const paths: Record<typeof file, string> = {
    export: "export.xlsx",
    "assumptions-template": "templates/assumptions.xlsx",
    "actuals-template": "templates/actuals.xlsx",
  };
  return `${caseUrl(initiativeId)}/${paths[file]}?language=${language}`;
}
