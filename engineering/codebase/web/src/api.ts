import type { FieldIssue } from "../../src/api/app.ts";
import type {
  AddEvidenceRequest,
  ChangeAssumptionRequest,
  FreezeRequest,
  RecordActualsRequest,
} from "../../src/api/requests.ts";
import type { Assumption, AssumptionKey } from "../../src/domain/assumption.ts";
import type { Initiative } from "../../src/domain/initiative.ts";
import type { Insight, Suggestion, SuggestionStatus } from "../../src/domain/suggestion.ts";
import type { ActualEntry, Variance } from "../../src/model/actuals.ts";
import type { CaseResults, CaseView } from "../../src/service/case-service.ts";
import type { StoredFrozenVersion } from "../../src/storage/versions.ts";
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

// The one place where JSON from the server gets a type without being checked
// field by field. It's our own server, and the server checked everything on
// the way in, so the browser trusts its answers. Data typed by a *person*
// (forms) is still checked by the server before it's saved.
async function call<T>(method: string, path: string, body: unknown): Promise<Wire<T>> {
  const response: Response = await fetch(path, {
    method: method,
    headers: { "Content-Type": "application/json" },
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

export function acceptSuggestion(suggestionId: number, owner: string, decidedBy: string): Promise<Wire<Suggestion>> {
  return call<Suggestion>("POST", `/api/suggestions/${suggestionId}/accept`, { owner: owner, decidedBy: decidedBy });
}

export function rejectSuggestion(suggestionId: number, decidedBy: string): Promise<Wire<Suggestion>> {
  return call<Suggestion>("POST", `/api/suggestions/${suggestionId}/reject`, { decidedBy: decidedBy });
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
    headers: { "Content-Type": "application/octet-stream" },
    body: file,
  });
  const json: unknown = await response.json();
  if (!response.ok) {
    throw toApiError(json, response.status);
  }
  return json as ImportResult;
}

export function importAssumptionsFile(initiativeId: string, file: File, by: string): Promise<ImportResult> {
  return upload(`${caseUrl(initiativeId)}/import/assumptions?by=${encodeURIComponent(by)}`, file);
}

export function importActualsFile(initiativeId: string, file: File, by: string): Promise<ImportResult> {
  return upload(`${caseUrl(initiativeId)}/import/actuals?by=${encodeURIComponent(by)}`, file);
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
