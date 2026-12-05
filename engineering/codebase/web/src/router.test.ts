import { describe, expect, it } from "vitest";
import { COMPANY_SECTIONS, FEATURES_SECTIONS, pathOf, PRODUCTS_SECTIONS, routeFromPath, SETTINGS_SECTIONS, tabOf } from "./router.ts";
import type { Route } from "./router.ts";

describe("routeFromPath", (): void => {
  it("reads each tab's subtab from its path", (): void => {
    expect(routeFromPath("/app/company/setup")).toEqual({ page: "company", section: "setup" });
    expect(routeFromPath("/app/products/hypothetical")).toEqual({ page: "products", section: "all" });
    expect(routeFromPath("/app/products/existing")).toEqual({ page: "products", section: "all" });
    expect(routeFromPath("/app/products/all/digital-account")).toEqual({ page: "product", productId: "digital-account" });
    expect(routeFromPath("/app/features/implementation/")).toEqual({ page: "features", section: "implementation" });
  });

  it("opens a product and a feature inside their tab", (): void => {
    expect(routeFromPath("/app/products/existing/digital-account")).toEqual({ page: "product", productId: "digital-account" });
    expect(routeFromPath("/app/features/all/pix-through-the-chatbot")).toEqual({
      page: "feature",
      featureId: "pix-through-the-chatbot",
      step: null,
    });
  });

  it("opens a feature at one step of its journey, and nothing past the steps", (): void => {
    expect(routeFromPath("/app/features/all/pix-through-the-chatbot/lever-map")).toEqual({
      page: "feature",
      featureId: "pix-through-the-chatbot",
      step: "lever-map",
    });
    expect(routeFromPath("/app/features/all/pix-through-the-chatbot/nope")).toEqual({ page: "products", section: "all" });
    expect(routeFromPath("/app/products/existing/a/brief")).toEqual({ page: "products", section: "all" });
  });

  it("opens a tab's main subtab when the subtab is missing or unknown", (): void => {
    expect(routeFromPath("/app/company")).toEqual({ page: "company", section: "overview" });
    expect(routeFromPath("/app/products/nope")).toEqual({ page: "products", section: "all" });
    expect(routeFromPath("/app/features")).toEqual({ page: "features", section: "all" });
  });

  it("opens Products › Existing for /app and for anything it doesn't know", (): void => {
    expect(routeFromPath("/app")).toEqual({ page: "products", section: "all" });
    expect(routeFromPath("/app/nope")).toEqual({ page: "products", section: "all" });
    expect(routeFromPath("/app/products/new/x")).toEqual({ page: "products", section: "all" });
    expect(routeFromPath("/app/products/existing/a/b")).toEqual({ page: "products", section: "all" });
    expect(routeFromPath("/somewhere-else")).toEqual({ page: "products", section: "all" });
  });
});

describe("pathOf", (): void => {
  it("is the inverse of routeFromPath for every subtab, product and feature", (): void => {
    const routes: Route[] = [
      { page: "product", productId: "crédito com parceiro" },
      { page: "feature", featureId: "pix-through-the-chatbot", step: null },
      { page: "feature", featureId: "pix-through-the-chatbot", step: "lever-map" },
    ];
    for (const section of COMPANY_SECTIONS) {
      routes.push({ page: "company", section: section });
    }
    for (const section of PRODUCTS_SECTIONS) {
      routes.push({ page: "products", section: section });
    }
    for (const section of FEATURES_SECTIONS) {
      routes.push({ page: "features", section: section });
    }
    for (const section of SETTINGS_SECTIONS) {
      routes.push({ page: "settings", section: section });
    }
    for (const route of routes) {
      expect(routeFromPath(pathOf(route))).toEqual(route);
    }
  });
});

describe("Settings", (): void => {
  it("opens Users, and sends the old Company › Access link there", (): void => {
    expect(routeFromPath("/app/settings")).toEqual({ page: "settings", section: "users" });
    expect(routeFromPath("/app/company/access")).toEqual({ page: "settings", section: "users" });
    expect(tabOf({ page: "settings", section: "users" })).toBe("settings");
  });
});

describe("Company › Goals", (): void => {
  it("sends the old link to Company projections, where the goals are followed", (): void => {
    expect(routeFromPath("/app/company/goals")).toEqual({ page: "company", section: "projections" });
    expect(routeFromPath("/app/features/goals")).toEqual({ page: "features", section: "all" });
  });
});

describe("tabOf", (): void => {
  it("puts a product under Products and a feature under Features", (): void => {
    expect(tabOf({ page: "product", productId: "x" })).toBe("products");
    expect(tabOf({ page: "feature", featureId: "x", step: null })).toBe("features");
    expect(tabOf({ page: "company", section: "setup" })).toBe("company");
  });
});
