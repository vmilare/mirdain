import type { DatabaseSync } from "node:sqlite";
import type { IsoDate } from "../domain/assumption.ts";
import type { MetricInput, Product, User } from "../domain/portfolio.ts";
import { parseStatements } from "../io/statements-excel.ts";
import type { OwnLine } from "../io/statements-excel.ts";
import type { PnlLine } from "../domain/pnl-lines.ts";
import { acceptedLines } from "./pnl-line-service.ts";
import type { ProductName } from "../io/statements-excel.ts";
import { checkStatements, monthsOf, profileFrom, replayRevenue } from "../model/company/statements.ts";
import type { ProfileValues, ReplayMonth, StatementIssue, StatementRow } from "../model/company/statements.ts";
import { decimalFromInteger } from "../model/decimal.ts";
import type { Decimal } from "../model/decimal.ts";
import { insertSignoff, insertStatements, readLatestSignoff, readLatestStatements } from "../storage/company-setup.ts";
import type { ProfileSignoff, StatementsUpload } from "../storage/company-setup.ts";
import { listProducts } from "../storage/portfolio.ts";
import { readCurrentMetricInputs } from "../storage/product-metrics.ts";
import { ConflictError, ForbiddenError } from "./errors.ts";
import { standardTemplateValue } from "./lever-service.ts";

// Company setup (PRD 02), led by Finance: the past statements uploaded,
// checked (R5), the profile they give (R4), the product model's revenue
// replayed against them (R6), Finance's sign-off (R7), the statements and
// the runway on screen (R10, R11). Every number is computed by the model
// (src/model/company) from the file as it was uploaded.

export interface ProductReplay {
  productId: string;
  productName: string;
  // "drivers": rebuilt from the product's drivers, a real check. "recorded":
  // the product has no driver figures, so its recorded revenue is compared,
  // which only checks that the two records agree.
  method: "drivers" | "recorded";
  months: ReplayMonth[];
}

export interface CompanySetupView {
  upload: { fileName: string; uploadedOn: IsoDate; uploadedBy: string; months: string[]; figures: number } | null;
  rows: StatementRow[];
  issues: StatementIssue[];
  // The profile the latest upload gives, waiting for sign-off.
  proposed: ProfileValues | null;
  replay: ProductReplay[];
  // The profile in force: signed by Finance, with which upload.
  signed: ProfileSignoff | null;
  // True when the signed profile is the latest upload's.
  signedIsLatest: boolean;
  products: ProductName[];
  // What cases use until Finance signs (the standard template).
  standard: { revenueTaxRate: Decimal | null; fixedCostsPerMonth: Decimal | null; incomeTaxRate: Decimal | null };
}

export function getCompanySetup(database: DatabaseSync): CompanySetupView {
  const products: ProductName[] = productNames(database);
  const upload: StatementsUpload | null = readLatestStatements(database);
  const signed: ProfileSignoff | null = readLatestSignoff(database);
  if (upload === null) {
    return { upload: null, rows: [], issues: [], proposed: null, replay: [], signed: signed, signedIsLatest: false, products: products, standard: standardValues() };
  }
  const ids: string[] = products.map((product: ProductName): string => product.id);
  return {
    upload: { fileName: upload.fileName, uploadedOn: upload.uploadedOn, uploadedBy: upload.uploadedBy, months: monthsOf(upload.rows), figures: upload.rows.length },
    rows: upload.rows,
    issues: checkStatements(upload.rows, ids),
    proposed: profileFrom(upload.rows, ids),
    replay: replays(database, upload.rows, products),
    signed: signed,
    signedIsLatest: signed !== null && signed.statementsId === upload.id,
    products: products,
    standard: standardValues(),
  };
}

function standardValues(): CompanySetupView["standard"] {
  return {
    revenueTaxRate: standardTemplateValue("revenueTaxRate"),
    fixedCostsPerMonth: standardTemplateValue("fixedCostsPerMonth"),
    incomeTaxRate: standardTemplateValue("incomeTaxRate"),
  };
}

// R3: Finance (or the Head of Product) uploads the statements.
export async function uploadStatements(database: DatabaseSync, file: Buffer, fileName: string, by: User, today: IsoDate): Promise<CompanySetupView> {
  requireSetupRole(by);
  const rows: StatementRow[] = await parseStatements(file, productNames(database), ownLinesForStatements(database));
  if (rows.length === 0) {
    throw new ConflictError("The file has no figures: fill the template's months and upload it again");
  }
  insertStatements(database, fileName.trim() === "" ? "statements.xlsx" : fileName.trim(), rows, today, by.name);
  return getCompanySetup(database);
}

// The products' accepted lines, as the template and the upload read them.
export function ownLinesForStatements(database: DatabaseSync): OwnLine[] {
  return acceptedLines(database).map((line: PnlLine): OwnLine => ({ id: line.id, productId: line.productId, name: line.name, category: line.category }));
}

// R7: a person in Finance signs the profile the latest upload gives, and
// becomes its owner; cases then use it instead of the standard template.
export function signProfile(database: DatabaseSync, by: User, today: IsoDate): CompanySetupView {
  if (by.role !== "finance") {
    throw new ForbiddenError("A person in Finance signs the company profile");
  }
  const upload: StatementsUpload | null = readLatestStatements(database);
  if (upload === null) {
    throw new ConflictError("Upload the company's statements before signing the profile");
  }
  const profile: ProfileValues = profileFrom(upload.rows, productNames(database).map((product: ProductName): string => product.id));
  insertSignoff(database, upload.id, profile, today, by.name);
  return getCompanySetup(database);
}

// The month the statements template ends with: the latest month of any
// product's figures, or last month when there are none.
export function templateEndMonth(database: DatabaseSync, today: IsoDate): string {
  let latest: string | null = null;
  for (const product of productNames(database)) {
    for (const input of readCurrentMetricInputs(database, product.id)) {
      if (latest === null || input.month > latest) {
        latest = input.month;
      }
    }
  }
  if (latest !== null) {
    return latest;
  }
  const year: number = Number(today.slice(0, 4));
  const month: number = Number(today.slice(5, 7)) - 1;
  return month === 0 ? `${year - 1}-12` : `${year}-${String(month).padStart(2, "0")}`;
}

function requireSetupRole(by: User): void {
  if (by.role !== "finance" && by.role !== "head-of-product") {
    throw new ForbiddenError("Company setup is led by Finance (or the Head of Product)");
  }
}

function productNames(database: DatabaseSync): ProductName[] {
  return listProducts(database)
    .filter((product: Product): boolean => product.kind === "existing")
    .map((product: Product): ProductName => ({ id: product.id, name: product.name }));
}

// R6: each month's gross revenue replayed from the product's own figures:
// active users × (balance × yield kept + card spend × interchange), or, for
// a product without those drivers, its recorded revenue.
function replays(database: DatabaseSync, rows: StatementRow[], products: ProductName[]): ProductReplay[] {
  const result: ProductReplay[] = [];
  for (const product of products) {
    const inputs: MetricInput[] = readCurrentMetricInputs(database, product.id);
    const replayed: Map<string, Decimal> = replayedRevenue(inputs);
    const method: ProductReplay["method"] = inputs.some((input: MetricInput): boolean => input.key === "averageBalance") ? "drivers" : "recorded";
    result.push({ productId: product.id, productName: product.name, method: method, months: replayRevenue(replayed, rows, product.id) });
  }
  return result;
}

const TWO: Decimal = decimalFromInteger(2);

function replayedRevenue(inputs: MetricInput[]): Map<string, Decimal> {
  const byMonth: Map<string, Map<string, Decimal>> = new Map<string, Map<string, Decimal>>();
  for (const input of inputs) {
    const month: Map<string, Decimal> = byMonth.get(input.month) ?? new Map<string, Decimal>();
    month.set(input.key, input.value);
    byMonth.set(input.month, month);
  }
  const replayed: Map<string, Decimal> = new Map<string, Decimal>();
  let previousUsers: Decimal | undefined = undefined;
  const months: string[] = Array.from(byMonth.keys()).sort();
  for (const month of months) {
    const figures: Map<string, Decimal> = byMonth.get(month) ?? new Map<string, Decimal>();
    const endUsers: Decimal | undefined = figures.get("activeUsers");
    // The month's average customers: halfway between last month's end and
    // this month's, when last month is known.
    const users: Decimal | undefined = endUsers !== undefined && previousUsers !== undefined ? endUsers.plus(previousUsers).dividedBy(TWO) : endUsers;
    previousUsers = endUsers;
    const balance: Decimal | undefined = figures.get("averageBalance");
    const yieldKept: Decimal | undefined = figures.get("yieldKept");
    const spend: Decimal | undefined = figures.get("cardSpend");
    const interchange: Decimal | undefined = figures.get("interchangeRate");
    if (users !== undefined && balance !== undefined && yieldKept !== undefined && spend !== undefined && interchange !== undefined) {
      replayed.set(month, users.times(balance).times(yieldKept).plus(users.times(spend).times(interchange)));
      continue;
    }
    const revenue: Decimal | undefined = figures.get("revenue");
    if (revenue !== undefined) {
      replayed.set(month, revenue);
    }
  }
  return replayed;
}
