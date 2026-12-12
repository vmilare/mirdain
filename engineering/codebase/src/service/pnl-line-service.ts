import type { DatabaseSync } from "node:sqlite";
import en from "../../web/locales/en.json" with { type: "json" };
import ptBR from "../../web/locales/pt-BR.json" with { type: "json" };
import type { IsoDate } from "../domain/assumption.ts";
import type { LineProposal, PnlLine } from "../domain/pnl-lines.ts";
import type { Product, User } from "../domain/portfolio.ts";
import { PRODUCT_LINES } from "../model/company/statements.ts";
import type { ProductLine } from "../model/company/statements.ts";
import { insertLineDecision, insertLineProposal, readLines } from "../storage/pnl-lines.ts";
import { readProduct } from "../storage/portfolio.ts";
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from "./errors.ts";

// A product's own P&L lines (founder, 2026-12-04, "1B"): the PM or the
// Head of Product proposes a line from the product's page; Finance accepts
// or declines it, the way it accepts the company's goals. An accepted line
// joins the statements template, under its product, and the statements,
// the pro forma and the features' cases can use it.

export interface ProductLines {
  // The five every product has.
  standard: ProductLine[];
  // The product's own, every status, oldest first.
  own: PnlLine[];
}

const MAX_NAME: number = 60;

export function getProductLines(database: DatabaseSync, productId: string): ProductLines {
  requireProduct(database, productId);
  return { standard: PRODUCT_LINES, own: readLines(database).filter((line: PnlLine): boolean => line.productId === productId) };
}

// Every product's accepted lines: what the template, the upload and the
// statements read.
export function acceptedLines(database: DatabaseSync): PnlLine[] {
  return readLines(database).filter((line: PnlLine): boolean => line.status === "accepted");
}

// Every line still waiting for Finance, across products.
export function proposedLines(database: DatabaseSync): PnlLine[] {
  return readLines(database).filter((line: PnlLine): boolean => line.status === "proposed");
}

export function proposeLine(database: DatabaseSync, productId: string, proposal: LineProposal, by: User, today: IsoDate): ProductLines {
  if (by.role === "finance") {
    throw new ForbiddenError("The product team proposes a line; Finance accepts or declines it");
  }
  requireProduct(database, productId);
  const name: string = proposal.name.trim();
  if (name.length < 2 || name.length > MAX_NAME) {
    throw new ValidationError(`A line's name takes 2 to ${MAX_NAME} characters`);
  }
  if (proposal.reason.trim() === "") {
    throw new ValidationError("Say why the product needs the line");
  }
  if (isStandardName(name)) {
    throw new ConflictError(`"${name}" is one of the standard lines every product has`);
  }
  const taken: PnlLine | undefined = readLines(database).find(
    (line: PnlLine): boolean => line.productId === productId && line.status !== "declined" && line.name.toLowerCase() === name.toLowerCase(),
  );
  if (taken !== undefined) {
    throw new ConflictError(`The product already has a line named "${taken.name}"`);
  }
  insertLineProposal(database, productId, { name: name, category: proposal.category, reason: proposal.reason.trim() }, today, by.name);
  return getProductLines(database, productId);
}

export function acceptLine(database: DatabaseSync, lineId: string, by: User, today: IsoDate): ProductLines {
  const line: PnlLine = requireProposed(database, lineId, by);
  insertLineDecision(database, lineId, true, null, today, by.name);
  return getProductLines(database, line.productId);
}

export function declineLine(database: DatabaseSync, lineId: string, note: string, by: User, today: IsoDate): ProductLines {
  const line: PnlLine = requireProposed(database, lineId, by);
  if (note.trim() === "") {
    throw new ValidationError("Say why the line is declined, so the product team knows");
  }
  insertLineDecision(database, lineId, false, note.trim(), today, by.name);
  return getProductLines(database, line.productId);
}

function requireProposed(database: DatabaseSync, lineId: string, by: User): PnlLine {
  if (by.role !== "finance") {
    throw new ForbiddenError("Finance accepts or declines a P&L line: the lines are the company's chart of accounts");
  }
  const line: PnlLine | undefined = readLines(database).find((item: PnlLine): boolean => item.id === lineId);
  if (line === undefined) {
    throw new NotFoundError(`No P&L line "${lineId}"`);
  }
  if (line.status !== "proposed") {
    throw new ConflictError(`"${line.name}" is already ${line.status}`);
  }
  return line;
}

// The standard lines' names in either language: a product's own line
// can't take one, or the upload couldn't tell them apart.
function isStandardName(name: string): boolean {
  const wanted: string = name.toLowerCase();
  const englishLabels: Record<string, string> = en.company.lines;
  const portugueseLabels: Record<string, string> = ptBR.company.lines;
  for (const line of PRODUCT_LINES) {
    const names: (string | undefined)[] = [line, englishLabels[line], portugueseLabels[line]];
    for (const known of names) {
      if (known !== undefined && known.toLowerCase() === wanted) {
        return true;
      }
    }
  }
  return false;
}

function requireProduct(database: DatabaseSync, productId: string): Product {
  const product: Product | null = readProduct(database, productId);
  if (product === null) {
    throw new NotFoundError(`No product "${productId}"`);
  }
  return product;
}
