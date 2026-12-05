import { useEffect, useState } from "react";
import { IMPLEMENTATION_STEPS } from "../../src/domain/portfolio.ts";
import type { ImplementationStep } from "../../src/domain/portfolio.ts";
import type { State } from "./react-helpers.ts";

// Which page of the product is open, kept in the address bar so that a page
// can be bookmarked, reloaded and reached with the browser's back and
// forward buttons (PRD 01, FR7). The browser's History API does the work
// (learning log, 2026-11-18).
//
// The founder's structure (decision log, 2026-11-17): Company, Products and
// Features, each with its subtabs, and since 2026-12-03 Settings, where the
// Head of Product configures who uses the app. A product or a feature opens
// inside its tab.

// The product lives under this path; the marketing website (PRD 07) has
// everything else.
export const PRODUCT_PATH: string = "/app";

export type Tab = "company" | "products" | "features" | "settings";

export type CompanySection = "overview" | "statements" | "projections" | "setup";
// Products › Existing and Hypothetical became All products (founder,
// 2026-12-04), like Features: one list in blocks.
export type ProductsSection = "all" | "new" | "implementation";
export type FeaturesSection = "all" | "new" | "implementation";
export type SettingsSection = "users";

// Each tab's subtabs, in the order the sidebar lists them.
export const COMPANY_SECTIONS: CompanySection[] = ["overview", "statements", "projections", "setup"];
export const PRODUCTS_SECTIONS: ProductsSection[] = ["all", "new", "implementation"];
export const FEATURES_SECTIONS: FeaturesSection[] = ["all", "new", "implementation"];
export const SETTINGS_SECTIONS: SettingsSection[] = ["users"];

export type Route =
  | { page: "company"; section: CompanySection }
  | { page: "products"; section: ProductsSection }
  // One existing product, opened from Products › Existing.
  | { page: "product"; productId: string }
  | { page: "features"; section: FeaturesSection }
  // One feature, opened from Features › All features, at one step of its
  // journey; null opens the step the feature is at.
  | { page: "feature"; featureId: string; step: ImplementationStep | null }
  | { page: "settings"; section: SettingsSection };

// Where each tab opens: its first subtab that works today.
export const TAB_HOMES: Record<Tab, Route> = {
  company: { page: "company", section: "overview" },
  products: { page: "products", section: "all" },
  features: { page: "features", section: "all" },
  settings: { page: "settings", section: "users" },
};

export const HOME: Route = TAB_HOMES.products;

// Which tab a page belongs to, for the sidebar.
export function tabOf(route: Route): Tab {
  switch (route.page) {
    case "company":
      return "company";
    case "products":
    case "product":
      return "products";
    case "features":
    case "feature":
      return "features";
    case "settings":
      return "settings";
  }
}

function isCompanySection(text: string): text is CompanySection {
  return COMPANY_SECTIONS.some((section: CompanySection): boolean => section === text);
}

function isProductsSection(text: string): text is ProductsSection {
  return PRODUCTS_SECTIONS.some((section: ProductsSection): boolean => section === text);
}

function isFeaturesSection(text: string): text is FeaturesSection {
  return FEATURES_SECTIONS.some((section: FeaturesSection): boolean => section === text);
}

function isSettingsSection(text: string): text is SettingsSection {
  return SETTINGS_SECTIONS.some((section: SettingsSection): boolean => section === text);
}

function isImplementationStep(text: string): text is ImplementationStep {
  return IMPLEMENTATION_STEPS.some((step: ImplementationStep): boolean => step === text);
}

// "/app/products/existing/digital-account" → { page: "product", productId: "digital-account" }.
// A tab alone opens its main subtab (TAB_HOMES); anything unknown opens HOME.
export function routeFromPath(path: string): Route {
  if (!path.startsWith(PRODUCT_PATH)) {
    return HOME;
  }
  const parts: string[] = path.slice(PRODUCT_PATH.length).split("/").filter((part: string): boolean => part !== "");
  const tab: string = parts[0] ?? "";
  const section: string = parts[1] ?? "";
  const id: string | undefined = parts[2];
  const step: string | undefined = parts[3];
  if (parts.length > 4) {
    return HOME;
  }
  // Only a feature has a fourth part: the step of its journey.
  if (step !== undefined) {
    if (tab === "features" && section === "all" && id !== undefined && isImplementationStep(step)) {
      return { page: "feature", featureId: decodeURIComponent(id), step: step };
    }
    return HOME;
  }
  // Users were Company › Access until 2026-12-03; old links still land there.
  if (tab === "company" && section === "access" && id === undefined) {
    return { page: "settings", section: "users" };
  }
  // Company › Goals until 2026-12-04: the goals are declared in Company
  // setup and followed in Company projections, where old links land.
  if (tab === "company" && section === "goals" && id === undefined) {
    return { page: "company", section: "projections" };
  }
  if (tab === "settings" && id === undefined) {
    return { page: "settings", section: isSettingsSection(section) ? section : "users" };
  }
  if (tab === "company" && id === undefined) {
    return { page: "company", section: isCompanySection(section) ? section : "overview" };
  }
  if (tab === "products") {
    // "existing" and "hypothetical" are the subtabs until 2026-12-04: old
    // links still open the product, or All products.
    if ((section === "all" || section === "existing" || section === "hypothetical") && id !== undefined) {
      return { page: "product", productId: decodeURIComponent(id) };
    }
    if (id === undefined) {
      return { page: "products", section: isProductsSection(section) ? section : "all" };
    }
  }
  if (tab === "features") {
    if (section === "all" && id !== undefined) {
      return { page: "feature", featureId: decodeURIComponent(id), step: null };
    }
    if (id === undefined) {
      return { page: "features", section: isFeaturesSection(section) ? section : "all" };
    }
  }
  return HOME;
}

export function pathOf(route: Route): string {
  switch (route.page) {
    case "company":
      return `${PRODUCT_PATH}/company/${route.section}`;
    case "settings":
      return `${PRODUCT_PATH}/settings/${route.section}`;
    case "products":
      return `${PRODUCT_PATH}/products/${route.section}`;
    case "product":
      return `${PRODUCT_PATH}/products/all/${encodeURIComponent(route.productId)}`;
    case "features":
      return `${PRODUCT_PATH}/features/${route.section}`;
    case "feature":
      if (route.step === null) {
        return `${PRODUCT_PATH}/features/all/${encodeURIComponent(route.featureId)}`;
      }
      return `${PRODUCT_PATH}/features/all/${encodeURIComponent(route.featureId)}/${route.step}`;
  }
}

export interface Navigation {
  route: Route;
  navigate: (route: Route) => void;
}

// The open page, and a function to open another one.
//
// navigate() writes the new path with history.pushState: the address bar
// changes and a new entry joins the history, but the browser doesn't load a
// page. When the user presses back or forward, the browser changes the path
// itself and fires "popstate"; we then read the path again.
export function useRoute(): Navigation {
  const [route, setRoute]: State<Route> = useState<Route>(routeFromPath(window.location.pathname));

  useEffect((): (() => void) => {
    function onPopState(): void {
      setRoute(routeFromPath(window.location.pathname));
    }
    window.addEventListener("popstate", onPopState);
    return (): void => window.removeEventListener("popstate", onPopState);
  }, []);

  function navigate(next: Route): void {
    const path: string = pathOf(next);
    if (path !== window.location.pathname) {
      window.history.pushState(null, "", path);
    }
    setRoute(next);
    // A new page starts at the top, as it would after a real page load.
    window.scrollTo(0, 0);
  }

  return { route: route, navigate: navigate };
}
