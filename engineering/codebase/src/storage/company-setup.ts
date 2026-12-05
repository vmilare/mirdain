import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import type { IsoDate } from "../domain/assumption.ts";
import { decimalTextSchema, isoDateSchema } from "../io/schemas.ts";
import { STATEMENT_LINES } from "../model/company/statements.ts";
import type { Derived, ProfileValues, StatementLine, StatementRow } from "../model/company/statements.ts";

// Company setup's records (PRD 02): uploads of the past statements and
// sign-offs of the profile they give. Only ever added; the newest counts.
// Both are stored as JSON (decimals as text) and checked by zod when read.

export interface StatementsUpload {
  id: number;
  fileName: string;
  rows: StatementRow[];
  uploadedOn: IsoDate;
  uploadedBy: string;
}

export interface ProfileSignoff {
  statementsId: number;
  profile: ProfileValues;
  signedOn: IsoDate;
  signedBy: string;
}

const lineSchema: z.ZodType<StatementLine> = z.enum(STATEMENT_LINES);

const rowSchema: z.ZodType<StatementRow, unknown> = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/),
  productId: z.string().nullable(),
  line: lineSchema,
  value: decimalTextSchema,
  cell: z.string(),
  // Uploads before the product's own lines (2026-12-04) have none.
  lineId: z.string().nullable().default(null),
});

const derivedSchema: z.ZodType<Derived, unknown> = z.object({ value: decimalTextSchema, months: z.number().int(), cells: z.array(z.string()) });

const profileSchema: z.ZodType<ProfileValues, unknown> = z.object({
  products: z.array(z.object({ productId: z.string(), revenueTaxRate: derivedSchema.nullable(), fixedCostsPerMonth: derivedSchema.nullable() })),
  incomeTaxRate: derivedSchema.nullable(),
  fromMonth: z.string().nullable(),
  toMonth: z.string().nullable(),
});

interface UploadRow {
  id: number;
  file_name: string;
  rows: string;
  uploaded_on: string;
  uploaded_by: string;
}

const uploadRowSchema: z.ZodType<UploadRow> = z.object({ id: z.number().int(), file_name: z.string(), rows: z.string(), uploaded_on: isoDateSchema, uploaded_by: z.string() });

interface SignoffRow {
  statements_id: number;
  profile: string;
  signed_on: string;
  signed_by: string;
}

const signoffRowSchema: z.ZodType<SignoffRow> = z.object({ statements_id: z.number().int(), profile: z.string(), signed_on: isoDateSchema, signed_by: z.string() });

export function insertStatements(database: DatabaseSync, fileName: string, rows: StatementRow[], uploadedOn: IsoDate, uploadedBy: string): number {
  const result: { lastInsertRowid: number | bigint } = database
    .prepare("INSERT INTO company_statements (file_name, rows, uploaded_on, uploaded_by) VALUES (?, ?, ?, ?)")
    .run(fileName, JSON.stringify(rows), uploadedOn, uploadedBy);
  return Number(result.lastInsertRowid);
}

export function readLatestStatements(database: DatabaseSync): StatementsUpload | null {
  const row: unknown = database.prepare("SELECT id, file_name, rows, uploaded_on, uploaded_by FROM company_statements ORDER BY id DESC LIMIT 1").get();
  if (row === undefined) {
    return null;
  }
  const parsed: UploadRow = uploadRowSchema.parse(row);
  return {
    id: parsed.id,
    fileName: parsed.file_name,
    rows: z.array(rowSchema).parse(JSON.parse(parsed.rows)),
    uploadedOn: parsed.uploaded_on,
    uploadedBy: parsed.uploaded_by,
  };
}

export function insertSignoff(database: DatabaseSync, statementsId: number, profile: ProfileValues, signedOn: IsoDate, signedBy: string): void {
  database
    .prepare("INSERT INTO company_profile_signoffs (statements_id, profile, signed_on, signed_by) VALUES (?, ?, ?, ?)")
    .run(statementsId, JSON.stringify(profile), signedOn, signedBy);
}

export function readLatestSignoff(database: DatabaseSync): ProfileSignoff | null {
  const row: unknown = database.prepare("SELECT statements_id, profile, signed_on, signed_by FROM company_profile_signoffs ORDER BY id DESC LIMIT 1").get();
  if (row === undefined) {
    return null;
  }
  const parsed: SignoffRow = signoffRowSchema.parse(row);
  return { statementsId: parsed.statements_id, profile: profileSchema.parse(JSON.parse(parsed.profile)), signedOn: parsed.signed_on, signedBy: parsed.signed_by };
}
