import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { loadDemo } from "../../demo/load-demo.ts";
import { exportProForma } from "../io/pro-forma-excel.ts";
import { NEW_PRODUCT_LAUNCH_ID } from "../../demo/taruma-new-product.ts";
import { writeDemoStatements } from "../../demo/taruma-statements.ts";
import type { ForecastDecision, ForecastStatus } from "../domain/forecast.ts";
import type { User } from "../domain/portfolio.ts";
import type { FinancialPeriod } from "../model/company/financials.ts";
import { decimalFromString, ZERO } from "../model/decimal.ts";
import type { Decimal } from "../model/decimal.ts";
import { openDatabase } from "../storage/database.ts";
import { listSuggestions } from "../storage/suggestions.ts";
import { getCompanyBurn, getCompanyOverview, getCompanyStatements, getCompanyValue, getProForma, parseSelections } from "./company-financials-service.ts";
import type { CompanyBurnView, CompanyOverview, CompanyStatementsView, CompanyValueView, ProFormaView } from "./company-financials-service.ts";
import { uploadStatements } from "./company-setup-service.ts";
import { acceptSuggestion } from "./inbox-service.ts";
import { ConflictError, ForbiddenError } from "./errors.ts";
import { addToForecast, getForecast, removeFromForecast } from "./forecast-service.ts";
import { freezePitch } from "./pitch-service.ts";
import { setDriverTarget } from "./sizing-service.ts";
import { addDriver } from "./value-driver-service.ts";

// The company's financials on the demo's fictional statements: the
// overview, the statements by period, the burn, the pro forma with and
// without the Pix feature, and the company's value.

const TODAY: string = "2026-12-03";
const PIX: string = "pix-through-the-chatbot";
const CASE: string = "taruma-pix-chatbot";
const CARLA: User = { id: "carla-mendes", name: "Carla Mendes", role: "finance", addedOn: "2026-10-20", addedBy: "Rafael Costa", removedOn: null, removedBy: null };
const ANA: User = { id: "ana-souza", name: "Ana Souza", role: "pm", addedOn: "2026-10-20", addedBy: "Rafael Costa", removedOn: null, removedBy: null };

let folder: string;
let database: DatabaseSync;

beforeEach(async (): Promise<void> => {
  folder = mkdtempSync(join(tmpdir(), "company-financials-"));
  await loadDemo(join(folder, "demo.sqlite"), join(folder, "baseline.xlsx"), { fallback: false });
  await writeDemoStatements(join(folder, "statements.xlsx"));
  database = openDatabase(join(folder, "demo.sqlite"));
});

afterEach((): void => {
  database.close();
  rmSync(folder, { recursive: true });
});

async function upload(): Promise<void> {
  await uploadStatements(database, readFileSync(join(folder, "statements.xlsx")), "statements.xlsx", CARLA, TODAY);
}

// The Pix feature's case, sized as in the pitch's test.
function sizePix(): void {
  addDriver(database, PIX, "monthlyRetention", "up", "Paying by chat keeps users", ANA, TODAY);
  for (const suggestion of listSuggestions(database, CASE, "pending")) {
    acceptSuggestion(database, suggestion.id, { owner: "Ana Souza", decidedBy: "Ana Souza" }, TODAY);
  }
  setDriverTarget(database, PIX, "monthlyRetention", { value: decimalFromString("0.9857"), byMonth: 9 }, ANA, TODAY);
}

function featureIds(view: ProFormaView): string[] {
  return view.features.map((feature: ProFormaView["features"][number]): string => feature.featureId);
}

function sumOf(periods: FinancialPeriod[], read: (period: FinancialPeriod) => Decimal | undefined): Decimal {
  let total: Decimal = ZERO;
  for (const period of periods) {
    total = total.plus(read(period) ?? ZERO);
  }
  return total;
}

describe("before any upload", (): void => {
  it("shows the company's details but no figures", (): void => {
    const overview: CompanyOverview = getCompanyOverview(database);
    expect(overview.details?.founded).toBe("2019");
    expect(overview.highlights).toBeNull();
    expect(getCompanyStatements(database, "ltm").periods).toEqual([]);
    expect(getCompanyBurn(database).burn).toBeNull();
  });
});

describe("with the statements uploaded", (): void => {
  it("gives the overview's highlights for the last two LTM blocks", async (): Promise<void> => {
    await upload();
    const overview: CompanyOverview = getCompanyOverview(database);
    expect(overview.highlights?.columns).toHaveLength(2);
    expect(overview.highlights?.columns[1]?.values.revenueGrowth?.greaterThan(ZERO)).toBe(true);
    expect(overview.activity[0]?.kind).toBe("statements-uploaded");
  });

  it("gives the statements by quarter, the balance sheet balanced", async (): Promise<void> => {
    await upload();
    const view: CompanyStatementsView = getCompanyStatements(database, "quarter");
    // Nov 2024 to Oct 2026: Q4 2024 (2 months) … Q4 2026 (1 month).
    expect(view.periods).toHaveLength(9);
    for (const period of view.periods) {
      expect(period.company.totalAssets?.toString()).toBe(period.company.liabilitiesAndEquity?.toString());
    }
  });

  it("shows the burn from the cash flow statement: R$ 8.2 million a month, 32 months of runway", async (): Promise<void> => {
    await upload();
    const view: CompanyBurnView = getCompanyBurn(database);
    expect(view.burn?.method).toBe("cash-flow");
    expect(view.burn?.netBurnPerMonth?.toFixed(0)).toBe("8180654");
    expect(view.burn?.runwayMonths?.toFixed(1)).toBe("32.3");
    expect(view.proForma?.months).toBe(36);
    // Losses narrow as revenue outgrows the fixed costs: the pro forma
    // turns cash-positive before the cash runs out.
    expect(view.proForma?.runsOut).toBe(false);
  });

  it("projects 36 months from revenue, offering no feature until a case can run", async (): Promise<void> => {
    await upload();
    const view: ProFormaView = getProForma(database, parseSelections(`${PIX}:base`), "ltm");
    // Only the demo's new product, already in the forecast; not Pix.
    expect(featureIds(view)).toEqual([NEW_PRODUCT_LAUNCH_ID]);
    expect(view.applied).toEqual([]);
    expect(view.periods).toHaveLength(3);
    expect(view.periods[0]?.projected).toBe(true);
    expect(view.drivers?.growthMethod).toBe("ltm-over-prior");
  });
});

describe("with the Pix feature's case", (): void => {
  // Sized, frozen and added to the company forecast (founder, 2026-12-04).
  function forecastPix(): void {
    sizePix();
    freezePitch(database, PIX, ANA, TODAY);
    addToForecast(database, PIX, ANA, TODAY);
  }

  it("offers no feature until one joins the company forecast", async (): Promise<void> => {
    await upload();
    sizePix();
    const view: ProFormaView = getProForma(database, parseSelections(`${PIX}:base`), "year");
    expect(featureIds(view)).not.toContain(PIX);
    expect(view.applied).toEqual([]);
  });

  it("adds the case on top when switched on, and changes nothing else", async (): Promise<void> => {
    await upload();
    forecastPix();
    const off: ProFormaView = getProForma(database, [], "year");
    const on: ProFormaView = getProForma(database, parseSelections(`${PIX}:base`), "year");
    expect(on.features.find((feature: ProFormaView["features"][number]): boolean => feature.featureId === PIX)?.source).toBe("frozen");
    expect(on.applied).toEqual([{ featureId: PIX, scenario: "base" }]);
    const featureRevenue: Decimal = sumOf(on.periods, (period: FinancialPeriod): Decimal | undefined => period.company.featureNetRevenue);
    expect(featureRevenue.greaterThan(ZERO)).toBe(true);
    // The feature's money lands on its product's lines (founder,
    // 2026-12-04, "4B"): net revenue rises by exactly the feature's, and
    // the products' own revenue before it is the same as without.
    const netChange: Decimal = sumOf(on.periods, (period: FinancialPeriod): Decimal | undefined => period.company.netRevenue).minus(
      sumOf(off.periods, (period: FinancialPeriod): Decimal | undefined => period.company.netRevenue),
    );
    expect(netChange.toFixed(6)).toBe(featureRevenue.toFixed(6));
    expect(sumOf(on.periods, (period: FinancialPeriod): Decimal | undefined => period.company.productNetRevenue).toFixed(6)).toBe(
      sumOf(off.periods, (period: FinancialPeriod): Decimal | undefined => period.company.productNetRevenue).toFixed(6),
    );
    const account: Decimal = sumOf(on.periods, (period: FinancialPeriod): Decimal | undefined => period.products.find((item: FinancialPeriod["products"][number]): boolean => item.productId === "digital-account")?.lines.grossRevenue);
    const accountOff: Decimal = sumOf(off.periods, (period: FinancialPeriod): Decimal | undefined => period.products.find((item: FinancialPeriod["products"][number]): boolean => item.productId === "digital-account")?.lines.grossRevenue);
    expect(account.greaterThan(accountOff)).toBe(true);
    expect(sumOf(on.baseline, (period: FinancialPeriod): Decimal | undefined => period.company.featureNetRevenue).isZero()).toBe(true);
  });

  it("keeps the version it joined with until someone moves it to a newer one", async (): Promise<void> => {
    await upload();
    forecastPix();
    freezePitch(database, PIX, ANA, TODAY);
    expect(getProForma(database, [], "ltm").features[0]).toMatchObject({ source: "frozen", version: 1, frozenOn: TODAY });

    addToForecast(database, PIX, ANA, TODAY);
    expect(getProForma(database, [], "ltm").features[0]).toMatchObject({ version: 2 });
  });

  it("drops the feature once it's taken out, and keeps every decision", async (): Promise<void> => {
    await upload();
    forecastPix();
    removeFromForecast(database, PIX, ANA, TODAY);
    expect(getProForma(database, parseSelections(`${PIX}:base`), "year").applied).toEqual([]);
    expect(getForecast(database, PIX).history.map((decision: ForecastDecision): boolean => decision.included)).toEqual([true, false]);
  });

  it("is the product team's decision, needs a frozen version, and Finance only reads", async (): Promise<void> => {
    await upload();
    sizePix();
    expect((): ForecastStatus => addToForecast(database, PIX, ANA, TODAY)).toThrow(ConflictError);
    freezePitch(database, PIX, ANA, TODAY);
    expect((): ForecastStatus => addToForecast(database, PIX, CARLA, TODAY)).toThrow(ForbiddenError);
  });

  it("exports the pro forma as on screen, with the feature switched on (PRD 02, R14)", async (): Promise<void> => {
    await upload();
    forecastPix();
    const view: ProFormaView = getProForma(database, parseSelections(`${PIX}:base`), "year");
    const workbook: ExcelJS.Workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(new Uint8Array(await exportProForma(view, "en")).buffer);
    const sheet: ExcelJS.Worksheet | undefined = workbook.getWorksheet("Pro forma");
    expect(String(sheet?.getCell("A2").value)).toContain("Pix through the chatbot (Base)");
    // Net income in the first projected column equals the model's.
    let found: number | null = null;
    sheet?.eachRow((row: ExcelJS.Row): void => {
      if (row.getCell(1).value === "Net income" && found === null) {
        found = Number(row.getCell(3).value);
      }
    });
    expect(found).toBe(view.periods[0]?.company.netIncome?.toNumber());
  });

  it("values the company with and without the feature", async (): Promise<void> => {
    await upload();
    forecastPix();
    const view: CompanyValueView = getCompanyValue(database, parseSelections(`${PIX}:optimistic`));
    expect(view.baseline).not.toBeNull();
    expect(view.withFeatures?.enterpriseValue.equals(view.baseline?.enterpriseValue ?? ZERO)).toBe(false);
    expect(view.sensitivity?.values).toHaveLength(3);
  });
});

describe("parseSelections", (): void => {
  it("reads feature:scenario pairs and drops unknown scenarios", (): void => {
    expect(parseSelections("a:base,b:best,c:optimistic,")).toEqual([
      { featureId: "a", scenario: "base" },
      { featureId: "c", scenario: "optimistic" },
    ]);
  });
});
