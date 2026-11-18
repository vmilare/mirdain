import { useEffect, useState } from "react";
import type { State } from "./react-helpers.ts";

// Which page of the product is open, kept in the address bar so that a page
// can be bookmarked, reloaded and reached with the browser's back and
// forward buttons (PRD 01, FR7). Four pages don't need a router library:
// the browser's History API does the work (learning log, 2026-11-18).

// The product lives under this path; the marketing website (PRD 07) has
// everything else.
export const PRODUCT_PATH: string = "/app";

export type Route =
  | { page: "products" }
  | { page: "product"; productId: string }
  | { page: "feature"; featureId: string }
  | { page: "company" };

export const HOME: Route = { page: "products" };

// "/app/products/digital-account" → { page: "product", productId: "digital-account" }.
// Anything it doesn't recognize opens the products list.
export function routeFromPath(path: string): Route {
  if (!path.startsWith(PRODUCT_PATH)) {
    return HOME;
  }
  const parts: string[] = path.slice(PRODUCT_PATH.length).split("/").filter((part: string): boolean => part !== "");
  const section: string | undefined = parts[0];
  const id: string | undefined = parts[1];
  if (section === "company" && parts.length === 1) {
    return { page: "company" };
  }
  if (section === "products" && id !== undefined && parts.length === 2) {
    return { page: "product", productId: decodeURIComponent(id) };
  }
  if (section === "features" && id !== undefined && parts.length === 2) {
    return { page: "feature", featureId: decodeURIComponent(id) };
  }
  return HOME;
}

export function pathOf(route: Route): string {
  switch (route.page) {
    case "products":
      return `${PRODUCT_PATH}/products`;
    case "product":
      return `${PRODUCT_PATH}/products/${encodeURIComponent(route.productId)}`;
    case "feature":
      return `${PRODUCT_PATH}/features/${encodeURIComponent(route.featureId)}`;
    case "company":
      return `${PRODUCT_PATH}/company`;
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
