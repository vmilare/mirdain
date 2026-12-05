import type { DatabaseSync } from "node:sqlite";
import type { IsoDate } from "../domain/assumption.ts";
import type { Initiative } from "../domain/initiative.ts";
import type {
  Company,
  Feature,
  FeatureDetails,
  ImplementationStatus,
  Product,
  ProductDetails,
  StatusChange,
  User,
} from "../domain/portfolio.ts";
import { inTransaction } from "../storage/database.ts";
import { readInitiative } from "../storage/initiatives.ts";
import {
  insertFeature,
  insertProduct,
  listFeatures,
  listProducts,
  readCompany,
  readFeature,
  readProduct,
  updateProductDetails,
} from "../storage/portfolio.ts";
import { createInitiative } from "./case-service.ts";
import { NotFoundError, ValidationError } from "./errors.ts";
import { readableId } from "./ids.ts";
import { getFeatureStatus, startFeatureStatus } from "./status-service.ts";

// The company, its products and their features (PRD 01, R2 to R4). Every
// change is signed by the user who made it.

// A feature and the step it is at now (R16).
export interface FeatureSummary {
  feature: Feature;
  status: StatusChange;
}

export interface ProductSummary {
  product: Product;
  features: FeatureSummary[];
}

// Everything the sidebar needs in one answer.
export interface Portfolio {
  // null until the company is set up.
  company: Company | null;
  products: ProductSummary[];
}

export interface FeatureView {
  feature: Feature;
  product: Product;
  status: ImplementationStatus;
}

// What a new feature's case starts with: today's Tarumã settings (a 36-month
// horizon, launch in month 4, payback expected by month 24). The brief
// (PRD 03) will let the PM set them.
export const DEFAULT_CASE_SETTINGS: Pick<Initiative, "horizonMonths" | "launchMonth" | "targetPaybackMonth"> = {
  horizonMonths: 36,
  launchMonth: 4,
  targetPaybackMonth: 24,
};

export interface NewFeature {
  name: string;
  description: string;
  // The question its case answers, e.g. "Is Pix through the chatbot a good
  // idea, and how do I defend it?". The screen proposes one from the name.
  question: string;
}

export function getPortfolio(database: DatabaseSync): Portfolio {
  const products: ProductSummary[] = [];
  for (const product of listProducts(database)) {
    products.push(summarize(database, product));
  }
  return { company: readCompany(database), products: products };
}

export function getProduct(database: DatabaseSync, productId: string): ProductSummary {
  return summarize(database, requireProduct(database, productId));
}

function summarize(database: DatabaseSync, product: Product): ProductSummary {
  const features: FeatureSummary[] = [];
  for (const feature of listFeatures(database, product.id)) {
    features.push({ feature: feature, status: getFeatureStatus(database, feature.id).current });
  }
  return { product: product, features: features };
}

// Existing products only: hypothetical ones arrive with PRD 08.
export function addProduct(database: DatabaseSync, details: ProductDetails, by: User, today: IsoDate): Product {
  return insertNewProduct(database, details, "existing", by, today);
}

// A product the company doesn't sell yet (PRD 08, founder 2026-12-04): it
// sits in Products › All products, in analysis, until its case is settled.
// It starts with its launch case, a feature of its own, so it walks the
// same journey as a feature from its brief on.
export function addHypotheticalProduct(database: DatabaseSync, details: ProductDetails, by: User, today: IsoDate): Product {
  const product: Product = insertNewProduct(database, details, "hypothetical", by, today);
  addFeature(
    database,
    product.id,
    { name: `${product.name} launch`, description: product.description, question: `Is launching ${product.name} a good idea, and how do I defend it?` },
    by,
    today,
  );
  return product;
}

function insertNewProduct(database: DatabaseSync, details: ProductDetails, kind: Product["kind"], by: User, today: IsoDate): Product {
  const clean: ProductDetails = cleanDetails(details, "product");
  const id: string = readableId(clean.name, (candidate: string): boolean => readProduct(database, candidate) !== null);
  insertProduct(database, {
    id: id,
    name: clean.name,
    description: clean.description,
    kind: kind,
    createdOn: today,
    createdBy: by.name,
  });
  return requireProduct(database, id);
}

export function renameProduct(database: DatabaseSync, productId: string, details: ProductDetails): Product {
  const clean: ProductDetails = cleanDetails(details, "product");
  if (!updateProductDetails(database, productId, clean)) {
    throw new NotFoundError(`No product "${productId}"`);
  }
  return requireProduct(database, productId);
}

// A feature and its case are created together, or not at all (FR9): a
// feature without a case, or a case nobody can reach, would be a broken row.
export function addFeature(
  database: DatabaseSync,
  productId: string,
  request: NewFeature,
  by: User,
  today: IsoDate,
): FeatureView {
  const product: Product = requireProduct(database, productId);
  const clean: FeatureDetails = cleanDetails({ name: request.name, description: request.description }, "feature");
  const question: string = request.question.trim();
  if (question === "") {
    throw new ValidationError("A feature's case needs a question");
  }
  // One id for both, free in both tables, so the case is easy to find.
  const id: string = readableId(clean.name, (candidate: string): boolean => {
    return readFeature(database, candidate) !== null || readInitiative(database, candidate) !== null;
  });
  inTransaction(database, (): void => {
    createInitiative(database, {
      id: id,
      name: clean.name,
      question: question,
      template: "retention",
      horizonMonths: DEFAULT_CASE_SETTINGS.horizonMonths,
      launchMonth: DEFAULT_CASE_SETTINGS.launchMonth,
      targetPaybackMonth: DEFAULT_CASE_SETTINGS.targetPaybackMonth,
      createdOn: today,
    });
    insertFeature(database, {
      id: id,
      productId: product.id,
      initiativeId: id,
      name: clean.name,
      description: clean.description,
      createdOn: today,
      createdBy: by.name,
    });
    startFeatureStatus(database, id, by, today);
  });
  return getFeature(database, id);
}

export function getFeature(database: DatabaseSync, featureId: string): FeatureView {
  const feature: Feature | null = readFeature(database, featureId);
  if (feature === null) {
    throw new NotFoundError(`No feature "${featureId}"`);
  }
  return {
    feature: feature,
    product: requireProduct(database, feature.productId),
    status: getFeatureStatus(database, featureId),
  };
}

function requireProduct(database: DatabaseSync, productId: string): Product {
  const product: Product | null = readProduct(database, productId);
  if (product === null) {
    throw new NotFoundError(`No product "${productId}"`);
  }
  return product;
}

function cleanDetails(details: ProductDetails, what: "product" | "feature"): ProductDetails {
  const name: string = details.name.trim();
  if (name === "") {
    throw new ValidationError(`A ${what} needs a name`);
  }
  return { name: name, description: details.description.trim() };
}
