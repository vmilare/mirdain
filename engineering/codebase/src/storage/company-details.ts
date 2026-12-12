import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import type { CompanyDetails } from "../domain/company-details.ts";

// The company's registration details, one record, stored as JSON and
// checked by zod when read. Saving replaces it: registration (R1) has no
// history yet.

const detailsSchema: z.ZodType<CompanyDetails> = z.object({
  headquarters: z.string(),
  founded: z.string(),
  website: z.string(),
  description: z.string(),
  tags: z.array(z.string()),
  officers: z.array(z.object({ role: z.string(), name: z.string() })),
});

const rowSchema: z.ZodType<{ content: string }> = z.object({ content: z.string() });

export function saveCompanyDetails(database: DatabaseSync, details: CompanyDetails): void {
  database
    .prepare("INSERT INTO company_details (id, content) VALUES (1, ?) ON CONFLICT (id) DO UPDATE SET content = excluded.content")
    .run(JSON.stringify(details));
}

export function readCompanyDetails(database: DatabaseSync): CompanyDetails | null {
  const row: unknown = database.prepare("SELECT content FROM company_details WHERE id = 1").get();
  if (row === undefined) {
    return null;
  }
  return detailsSchema.parse(JSON.parse(rowSchema.parse(row).content));
}
