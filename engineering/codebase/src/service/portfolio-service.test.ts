import type { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import type { Product, User } from "../domain/portfolio.ts";
import { openDatabase } from "../storage/database.ts";
import { readInitiative } from "../storage/initiatives.ts";
import { saveCompany } from "../storage/portfolio.ts";
import { NotFoundError, ValidationError } from "./errors.ts";
import { slugOf } from "./ids.ts";
import { addFeature, addProduct, getFeature, getPortfolio, getProduct, renameProduct } from "./portfolio-service.ts";
import type { FeatureView, Portfolio } from "./portfolio-service.ts";

const TODAY: string = "2026-11-18";

const ANA: User = {
  id: "ana-souza",
  name: "Ana Souza",
  role: "member",
  addedOn: "2026-10-20",
  addedBy: "Carla Mendes",
  removedOn: null,
  removedBy: null,
};

const PIX: { name: string; description: string; question: string } = {
  name: "Pix through the chatbot",
  description: "Send a Pix by asking the in-app assistant",
  question: "Is Pix through the chatbot a good idea, and how do I defend it?",
};

function databaseWithAccount(): DatabaseSync {
  const database: DatabaseSync = openDatabase(":memory:");
  addProduct(database, { name: "Digital account", description: "Payment account for individuals" }, ANA, TODAY);
  return database;
}

describe("readable ids", (): void => {
  it("drops accents and punctuation", (): void => {
    expect(slugOf("Crédito com parceiro!")).toBe("credito-com-parceiro");
    expect(slugOf("???")).toBe("item");
  });
});

describe("products", (): void => {
  it("adds an existing product, signed by the user", (): void => {
    const database: DatabaseSync = databaseWithAccount();

    expect(getProduct(database, "digital-account").product).toEqual({
      id: "digital-account",
      name: "Digital account",
      description: "Payment account for individuals",
      kind: "existing",
      createdOn: TODAY,
      createdBy: "Ana Souza",
    });
  });

  it("gives a second product with the same name its own id", (): void => {
    const database: DatabaseSync = databaseWithAccount();
    const second: Product = addProduct(database, { name: "Digital account", description: "" }, ANA, TODAY);

    expect(second.id).toBe("digital-account-2");
  });

  it("renames a product, and refuses an empty name or an unknown id", (): void => {
    const database: DatabaseSync = databaseWithAccount();

    expect(renameProduct(database, "digital-account", { name: " Conta digital ", description: "PF" })).toMatchObject({
      id: "digital-account",
      name: "Conta digital",
    });
    expect((): Product => renameProduct(database, "digital-account", { name: " ", description: "" })).toThrow(ValidationError);
    expect((): Product => renameProduct(database, "nope", { name: "X", description: "" })).toThrow(NotFoundError);
  });
});

describe("features", (): void => {
  it("creates the feature and its case together, with the same id", (): void => {
    const database: DatabaseSync = databaseWithAccount();
    const view: FeatureView = addFeature(database, "digital-account", PIX, ANA, TODAY);

    expect(view.feature).toMatchObject({
      id: "pix-through-the-chatbot",
      productId: "digital-account",
      initiativeId: "pix-through-the-chatbot",
      createdBy: "Ana Souza",
    });
    expect(view.product.id).toBe("digital-account");
    expect(readInitiative(database, "pix-through-the-chatbot")).toMatchObject({
      question: PIX.question,
      template: "retention",
      horizonMonths: 36,
    });
  });

  it("creates neither when the feature can't be saved", (): void => {
    const database: DatabaseSync = databaseWithAccount();
    // Break the features table so its insert fails after the case's insert
    // succeeded: the transaction must undo the case too.
    database.exec("DROP TABLE features");
    database.exec("CREATE TABLE features (id TEXT PRIMARY KEY CHECK (id = 'never'))");

    expect((): FeatureView => addFeature(database, "digital-account", PIX, ANA, TODAY)).toThrow();
    expect(readInitiative(database, "pix-through-the-chatbot")).toBeNull();
  });

  it("skips an id already used by a case that isn't a feature", (): void => {
    const database: DatabaseSync = databaseWithAccount();
    const first: FeatureView = addFeature(database, "digital-account", PIX, ANA, TODAY);
    const second: FeatureView = addFeature(database, "digital-account", PIX, ANA, TODAY);

    expect([first.feature.id, second.feature.id]).toEqual(["pix-through-the-chatbot", "pix-through-the-chatbot-2"]);
  });

  it("refuses an unknown product, an empty name and an empty question", (): void => {
    const database: DatabaseSync = databaseWithAccount();

    expect((): FeatureView => addFeature(database, "nope", PIX, ANA, TODAY)).toThrow(NotFoundError);
    expect((): FeatureView => addFeature(database, "digital-account", { ...PIX, name: "" }, ANA, TODAY)).toThrow(ValidationError);
    expect((): FeatureView => addFeature(database, "digital-account", { ...PIX, question: " " }, ANA, TODAY)).toThrow(ValidationError);
  });

  it("answers 404 for an unknown feature", (): void => {
    expect((): FeatureView => getFeature(databaseWithAccount(), "nope")).toThrow(NotFoundError);
  });
});

describe("the portfolio", (): void => {
  it("has no company until it is set up, and lists each product with its features", (): void => {
    const database: DatabaseSync = databaseWithAccount();
    addProduct(database, { name: "Partner credit", description: "" }, ANA, TODAY);
    addFeature(database, "digital-account", PIX, ANA, TODAY);

    const before: Portfolio = getPortfolio(database);
    saveCompany(database, { name: "Tarumã", legalType: "Payment institution", createdOn: TODAY });
    const after: Portfolio = getPortfolio(database);

    expect(before.company).toBeNull();
    expect(after.company).toMatchObject({ name: "Tarumã" });
    expect(namesOf(after)).toEqual([["Digital account", "Pix through the chatbot"], ["Partner credit"]]);
  });
});

// Each product's name followed by its features' names.
function namesOf(portfolio: Portfolio): string[][] {
  const rows: string[][] = [];
  for (const summary of portfolio.products) {
    const row: string[] = [summary.product.name];
    for (const item of summary.features) {
      row.push(item.feature.name);
    }
    rows.push(row);
  }
  return rows;
}
