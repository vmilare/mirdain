import type { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
import type { Company, Feature, Product } from "../domain/portfolio.ts";
import { testInitiative } from "../ledger/fixtures.ts";
import { openDatabase } from "./database.ts";
import { insertInitiative } from "./initiatives.ts";
import {
  insertFeature,
  insertProduct,
  listFeatures,
  listProducts,
  readCompany,
  readFeature,
  readProduct,
  saveCompany,
  updateFeatureDetails,
  updateProductDetails,
} from "./portfolio.ts";

const TARUMA: Company = { name: "Tarumã", legalType: "Payment institution", createdOn: "2026-10-20" };

function testProduct(id: string, name: string, createdOn: string): Product {
  return { id: id, name: name, description: "", kind: "existing", createdOn: createdOn, createdBy: "Carla Mendes" };
}

function testFeature(productId: string, initiativeId: string): Feature {
  return {
    id: "pix-chatbot",
    productId: productId,
    initiativeId: initiativeId,
    name: "Pix through the chatbot",
    description: "Send a Pix by asking the in-app assistant",
    createdOn: "2026-10-20",
    createdBy: "Ana Souza",
  };
}

// A database with the digital account and the Pix case, ready for a feature.
function databaseWithProductAndCase(): DatabaseSync {
  const database: DatabaseSync = openDatabase(":memory:");
  insertProduct(database, testProduct("digital-account", "Digital account", "2026-10-20"));
  insertInitiative(database, testInitiative());
  return database;
}

describe("company", (): void => {
  it("is null until it is saved", (): void => {
    expect(readCompany(openDatabase(":memory:"))).toBeNull();
  });

  it("keeps one row: saving again replaces the details", (): void => {
    const database: DatabaseSync = openDatabase(":memory:");
    saveCompany(database, TARUMA);
    saveCompany(database, { ...TARUMA, name: "Tarumã Pagamentos" });

    expect(readCompany(database)).toEqual({ ...TARUMA, name: "Tarumã Pagamentos" });
    expect(database.prepare("SELECT count(*) AS count FROM company").get()).toEqual({ count: 1 });
  });
});

describe("products", (): void => {
  it("reads back what was inserted, and null for an unknown id", (): void => {
    const database: DatabaseSync = openDatabase(":memory:");
    const product: Product = testProduct("digital-account", "Digital account", "2026-10-20");
    insertProduct(database, product);

    expect(readProduct(database, "digital-account")).toEqual(product);
    expect(readProduct(database, "nope")).toBeNull();
  });

  it("lists products oldest first", (): void => {
    const database: DatabaseSync = openDatabase(":memory:");
    insertProduct(database, testProduct("partner-credit", "Partner credit", "2026-10-21"));
    insertProduct(database, testProduct("digital-account", "Digital account", "2026-10-20"));

    expect(listProducts(database).map((product: Product): string => product.id)).toEqual([
      "digital-account",
      "partner-credit",
    ]);
  });

  it("renames a product without touching who created it", (): void => {
    const database: DatabaseSync = openDatabase(":memory:");
    insertProduct(database, testProduct("digital-account", "Digital account", "2026-10-20"));

    expect(updateProductDetails(database, "digital-account", { name: "Conta", description: "PF" })).toBe(true);
    expect(readProduct(database, "digital-account")).toMatchObject({ name: "Conta", createdBy: "Carla Mendes" });
    expect(updateProductDetails(database, "nope", { name: "X", description: "" })).toBe(false);
  });

  it("refuses an empty name", (): void => {
    const database: DatabaseSync = openDatabase(":memory:");

    expect((): void => insertProduct(database, testProduct("blank", "  ", "2026-10-20"))).toThrow(/CHECK/);
  });
});

describe("features", (): void => {
  it("reads back a feature and lists it under its product", (): void => {
    const database: DatabaseSync = databaseWithProductAndCase();
    const feature: Feature = testFeature("digital-account", testInitiative().id);
    insertFeature(database, feature);

    expect(readFeature(database, "pix-chatbot")).toEqual(feature);
    expect(listFeatures(database, "digital-account")).toEqual([feature]);
    expect(listFeatures(database, "partner-credit")).toEqual([]);
  });

  it("needs an existing product and an existing case", (): void => {
    const database: DatabaseSync = databaseWithProductAndCase();

    expect((): void => insertFeature(database, testFeature("nope", testInitiative().id))).toThrow(/FOREIGN KEY/);
    expect((): void => insertFeature(database, testFeature("digital-account", "nope"))).toThrow(/FOREIGN KEY/);
  });

  it("refuses a second feature for the same case", (): void => {
    const database: DatabaseSync = databaseWithProductAndCase();
    insertFeature(database, testFeature("digital-account", testInitiative().id));
    const second: Feature = { ...testFeature("digital-account", testInitiative().id), id: "another" };

    expect((): void => insertFeature(database, second)).toThrow(/UNIQUE/);
  });

  it("renames a feature", (): void => {
    const database: DatabaseSync = databaseWithProductAndCase();
    insertFeature(database, testFeature("digital-account", testInitiative().id));

    expect(updateFeatureDetails(database, "pix-chatbot", { name: "Pix by chat", description: "" })).toBe(true);
    expect(readFeature(database, "pix-chatbot")).toMatchObject({ name: "Pix by chat" });
  });
});
