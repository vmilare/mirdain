import type { DatabaseSync } from "node:sqlite";
import { z } from "zod";
import type { Company, Feature, FeatureDetails, Product, ProductDetails, ProductKind } from "../domain/portfolio.ts";
import { isoDateSchema, productKindSchema } from "../io/schemas.ts";

// The company, its products and their features. Unlike assumptions, these
// are updated in place: a renamed product has no figures that depend on its
// old name, so its name has no history to keep.

// ---- Company ----

interface CompanyRow {
  name: string;
  legal_type: string;
  created_on: string;
}

const companyRowSchema: z.ZodType<CompanyRow> = z.object({
  name: z.string(),
  legal_type: z.string(),
  created_on: isoDateSchema,
});

// Saves the one company of this file, replacing it if it exists. The table
// only allows id 1, so there can never be a second company.
export function saveCompany(database: DatabaseSync, company: Company): void {
  database
    .prepare(
      `INSERT INTO company (id, name, legal_type, created_on) VALUES (1, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET name = excluded.name, legal_type = excluded.legal_type`,
    )
    .run(company.name, company.legalType, company.createdOn);
}

export function readCompany(database: DatabaseSync): Company | null {
  const row: unknown = database.prepare("SELECT name, legal_type, created_on FROM company WHERE id = 1").get();
  if (row === undefined) {
    return null;
  }
  const parsed: CompanyRow = companyRowSchema.parse(row);
  return { name: parsed.name, legalType: parsed.legal_type, createdOn: parsed.created_on };
}

// ---- Products ----

interface ProductRow {
  id: string;
  name: string;
  description: string;
  kind: ProductKind;
  created_on: string;
  created_by: string;
}

const productRowSchema: z.ZodType<ProductRow> = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  kind: productKindSchema,
  created_on: isoDateSchema,
  created_by: z.string(),
});

function toProduct(row: ProductRow): Product {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    kind: row.kind,
    createdOn: row.created_on,
    createdBy: row.created_by,
  };
}

export function insertProduct(database: DatabaseSync, product: Product): void {
  database
    .prepare(
      `INSERT INTO products (id, name, description, kind, created_on, created_by)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(product.id, product.name, product.description, product.kind, product.createdOn, product.createdBy);
}

export function readProduct(database: DatabaseSync, id: string): Product | null {
  const row: unknown = database.prepare("SELECT * FROM products WHERE id = ?").get(id);
  if (row === undefined) {
    return null;
  }
  return toProduct(productRowSchema.parse(row));
}

// Oldest first, so the sidebar keeps its order as products are added.
export function listProducts(database: DatabaseSync): Product[] {
  const rows: unknown[] = database.prepare("SELECT * FROM products ORDER BY created_on, id").all();
  return rows.map((row: unknown): Product => toProduct(productRowSchema.parse(row)));
}

// Returns false if there is no product with that id.
export function updateProductDetails(database: DatabaseSync, id: string, details: ProductDetails): boolean {
  const result: { changes: number | bigint } = database
    .prepare("UPDATE products SET name = ?, description = ? WHERE id = ?")
    .run(details.name, details.description, id);
  return Number(result.changes) > 0;
}

// ---- Features ----

interface FeatureRow {
  id: string;
  product_id: string;
  initiative_id: string;
  name: string;
  description: string;
  created_on: string;
  created_by: string;
}

const featureRowSchema: z.ZodType<FeatureRow> = z.object({
  id: z.string(),
  product_id: z.string(),
  initiative_id: z.string(),
  name: z.string(),
  description: z.string(),
  created_on: isoDateSchema,
  created_by: z.string(),
});

function toFeature(row: FeatureRow): Feature {
  return {
    id: row.id,
    productId: row.product_id,
    initiativeId: row.initiative_id,
    name: row.name,
    description: row.description,
    createdOn: row.created_on,
    createdBy: row.created_by,
  };
}

// The product and the case must already exist (REFERENCES), and the case
// can't belong to another feature (UNIQUE).
export function insertFeature(database: DatabaseSync, feature: Feature): void {
  database
    .prepare(
      `INSERT INTO features (id, product_id, initiative_id, name, description, created_on, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      feature.id,
      feature.productId,
      feature.initiativeId,
      feature.name,
      feature.description,
      feature.createdOn,
      feature.createdBy,
    );
}

export function readFeature(database: DatabaseSync, id: string): Feature | null {
  const row: unknown = database.prepare("SELECT * FROM features WHERE id = ?").get(id);
  if (row === undefined) {
    return null;
  }
  return toFeature(featureRowSchema.parse(row));
}

// The feature that owns a case, or null for a case with no feature (one
// started from Claude with start_case).
export function readFeatureByInitiative(database: DatabaseSync, initiativeId: string): Feature | null {
  const row: unknown = database.prepare("SELECT * FROM features WHERE initiative_id = ?").get(initiativeId);
  if (row === undefined) {
    return null;
  }
  return toFeature(featureRowSchema.parse(row));
}

// One product's features, oldest first.
export function listFeatures(database: DatabaseSync, productId: string): Feature[] {
  const rows: unknown[] = database
    .prepare("SELECT * FROM features WHERE product_id = ? ORDER BY created_on, id")
    .all(productId);
  return rows.map((row: unknown): Feature => toFeature(featureRowSchema.parse(row)));
}

export function updateFeatureDetails(database: DatabaseSync, id: string, details: FeatureDetails): boolean {
  const result: { changes: number | bigint } = database
    .prepare("UPDATE features SET name = ?, description = ? WHERE id = ?")
    .run(details.name, details.description, id);
  return Number(result.changes) > 0;
}
