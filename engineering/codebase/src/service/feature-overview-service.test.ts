import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadDemo } from "../../demo/load-demo.ts";
import type { User } from "../domain/portfolio.ts";
import { decimalFromString } from "../model/decimal.ts";
import { openDatabase } from "../storage/database.ts";
import { listSuggestions } from "../storage/suggestions.ts";
import { getFeatureOverview } from "./feature-overview-service.ts";
import type { FeatureOverview, ProductFeatures } from "./feature-overview-service.ts";
import { addToForecast } from "./forecast-service.ts";
import { acceptSuggestion } from "./inbox-service.ts";
import { freezePitch } from "./pitch-service.ts";
import { setDriverTarget } from "./sizing-service.ts";
import { addDriver } from "./value-driver-service.ts";

const TODAY: string = "2026-12-04";
const PIX: string = "pix-through-the-chatbot";
const CASE: string = "taruma-pix-chatbot";
const ANA: User = { id: "ana-souza", name: "Ana Souza", role: "pm", addedOn: "2026-10-20", addedBy: "Rafael Costa", removedOn: null, removedBy: null };

let folder: string;
let database: DatabaseSync;

beforeEach(async (): Promise<void> => {
  folder = mkdtempSync(join(tmpdir(), "feature-overview-"));
  await loadDemo(join(folder, "demo.sqlite"), join(folder, "baseline.xlsx"), { fallback: false });
  database = openDatabase(join(folder, "demo.sqlite"));
});

afterEach((): void => {
  database.close();
  rmSync(folder, { recursive: true });
});

// The Pix case, sized and frozen.
function freezePix(): void {
  addDriver(database, PIX, "monthlyRetention", "up", "Paying by chat keeps users", ANA, TODAY);
  for (const suggestion of listSuggestions(database, CASE, "pending")) {
    acceptSuggestion(database, suggestion.id, { owner: "Ana Souza", decidedBy: "Ana Souza" }, TODAY);
  }
  setDriverTarget(database, PIX, "monthlyRetention", { value: decimalFromString("0.9857"), byMonth: 9 }, ANA, TODAY);
  freezePitch(database, PIX, ANA, TODAY);
}

function digitalAccount(overview: FeatureOverview): ProductFeatures | undefined {
  return overview.products.find((item: ProductFeatures): boolean => item.product.id === "digital-account");
}

describe("All features, in analysis and analyzed (founder, 2026-12-04)", (): void => {
  it("keeps a feature in analysis until a version of its pitch is frozen", (): void => {
    const account: ProductFeatures | undefined = digitalAccount(getFeatureOverview(database));
    expect(account?.inAnalysis.map((item: ProductFeatures["inAnalysis"][number]): string => item.feature.id)).toEqual([PIX]);
    expect(account?.analyzed).toEqual([]);
    expect(account?.analyzedNetProfit.isZero()).toBe(true);
  });

  it("moves it to analyzed with its base case, and totals the product only with what's in the forecast", (): void => {
    freezePix();
    const frozen: ProductFeatures | undefined = digitalAccount(getFeatureOverview(database));
    const pix: ProductFeatures["analyzed"][number] | undefined = frozen?.analyzed[0];
    expect(frozen?.inAnalysis).toEqual([]);
    expect(pix).toMatchObject({ version: 1, frozenBy: "Ana Souza", inForecast: null });
    expect(frozen?.analyzedNetProfit.toString()).toBe(pix?.netProfitChange?.toString());
    expect(frozen?.forecastNetProfit.isZero()).toBe(true);

    addToForecast(database, PIX, ANA, TODAY);
    const forecast: ProductFeatures | undefined = digitalAccount(getFeatureOverview(database));
    expect(forecast?.analyzed[0]?.inForecast).toBe(1);
    expect(forecast?.forecastNetProfit.toString()).toBe(pix?.netProfitChange?.toString());
  });
});
