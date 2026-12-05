import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadDemo } from "../../demo/load-demo.ts";
import { writeDemoStatements } from "../../demo/taruma-statements.ts";
import type { User } from "../domain/portfolio.ts";
import { openDatabase } from "../storage/database.ts";
import { uploadStatements } from "./company-setup-service.ts";
import { addHypotheticalProduct } from "./portfolio-service.ts";
import { getProductPnl, getProductsOverview } from "./product-overview-service.ts";
import type { ProductCard, ProductPnl, ProductsOverview } from "./product-overview-service.ts";

const TODAY: string = "2026-12-04";
const ANA: User = { id: "ana-souza", name: "Ana Souza", role: "pm", addedOn: "2026-10-20", addedBy: "Rafael Costa", removedOn: null, removedBy: null };
const CARLA: User = { id: "carla-mendes", name: "Carla Mendes", role: "finance", addedOn: "2026-10-20", addedBy: "Rafael Costa", removedOn: null, removedBy: null };

let folder: string;
let database: DatabaseSync;

beforeEach(async (): Promise<void> => {
  folder = mkdtempSync(join(tmpdir(), "product-overview-"));
  await loadDemo(join(folder, "demo.sqlite"), join(folder, "baseline.xlsx"), { fallback: false });
  await writeDemoStatements(join(folder, "statements.xlsx"));
  database = openDatabase(join(folder, "demo.sqlite"));
});

afterEach((): void => {
  database.close();
  rmSync(folder, { recursive: true });
});

describe("Products › All products (founder, 2026-12-04)", (): void => {
  it("splits the products sold today from the ones being weighed", (): void => {
    addHypotheticalProduct(database, { name: "Investments", description: "Funds in the app" }, ANA, TODAY);
    const overview: ProductsOverview = getProductsOverview(database);
    expect(overview.existing.map((card: ProductCard): string => card.product.id)).toEqual(["digital-account", "partner-credit"]);
    // The demo's own new product, then the one just added.
    expect(overview.hypothetical.map((card: ProductCard): string => card.product.name)).toEqual(["Tarumã Investments", "Investments"]);
    // It starts with its launch case, at the brief.
    expect(overview.hypothetical[1]?.launch?.feature.name).toBe("Investments launch");
    expect(overview.hypothetical[1]?.launch?.status.step).toBe("brief");
    expect(overview.existing[0]?.features).toEqual({ inAnalysis: 1, analyzed: 0, inForecast: 0 });
    expect(overview.existing[0]?.lastTwelveMonths).toBeNull();
  });

  it("shows each product's own P&L once the statements are in: two years of figures, three projected", async (): Promise<void> => {
    await uploadStatements(database, readFileSync(join(folder, "statements.xlsx")), "statements.xlsx", CARLA, TODAY);
    const card: ProductCard | undefined = getProductsOverview(database).existing[0];
    expect(card?.lastTwelveMonths?.toMonth).toBe("2026-10");
    expect(card?.lastTwelveMonths?.netRevenue.greaterThan(0)).toBe(true);
    const pnl: ProductPnl = getProductPnl(database, "digital-account");
    expect(pnl.columns.map((column: ProductPnl["columns"][number]): boolean => column.projected)).toEqual([false, false, true, true, true]);
    const first: ProductPnl["columns"][number] | undefined = pnl.columns[0];
    expect(first?.lines.netRevenue?.toString()).toBe(first?.lines.grossRevenue?.minus(first.lines.revenueTaxes ?? 0).toString());
  });
});
