import { describe, expect, it } from "vitest";
import { pathOf, routeFromPath } from "./router.ts";
import type { Route } from "./router.ts";

describe("routeFromPath", (): void => {
  it("reads each page from its path", (): void => {
    expect(routeFromPath("/app/company")).toEqual({ page: "company" });
    expect(routeFromPath("/app/products")).toEqual({ page: "products" });
    expect(routeFromPath("/app/products/digital-account")).toEqual({ page: "product", productId: "digital-account" });
    expect(routeFromPath("/app/features/pix-through-the-chatbot/")).toEqual({
      page: "feature",
      featureId: "pix-through-the-chatbot",
    });
  });

  it("opens the products list for /app and for anything it doesn't know", (): void => {
    expect(routeFromPath("/app")).toEqual({ page: "products" });
    expect(routeFromPath("/app/")).toEqual({ page: "products" });
    expect(routeFromPath("/app/nope")).toEqual({ page: "products" });
    expect(routeFromPath("/app/products/a/b")).toEqual({ page: "products" });
    expect(routeFromPath("/somewhere-else")).toEqual({ page: "products" });
  });
});

describe("pathOf", (): void => {
  it("is the inverse of routeFromPath, ids with odd characters included", (): void => {
    const routes: Route[] = [
      { page: "company" },
      { page: "products" },
      { page: "product", productId: "crédito com parceiro" },
      { page: "feature", featureId: "pix-through-the-chatbot" },
    ];
    for (const route of routes) {
      expect(routeFromPath(pathOf(route))).toEqual(route);
    }
  });
});
