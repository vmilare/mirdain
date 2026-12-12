import { StrictMode } from "react";
import type { JSX } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { APP_NAME } from "../../src/config/app.ts";
import { App } from "./App.tsx";
import { savedLanguage, setUpTranslations } from "./i18n.ts";
import { PRODUCT_PATH } from "./router.ts";
import { Site } from "./site/Site.tsx";
import { applyTheme, savedTheme } from "./theme.ts";
// Fonts are bundled with the app (not loaded from Google), so the demo looks
// the same offline. Inter for text and numbers; Jost Medium for the brand.
import "@fontsource-variable/inter";
import "@fontsource/jost/500.css";
import "./styles.css";

// The browser starts here (web/index.html loads this file).
setUpTranslations(savedLanguage());
// Before the first render, so a saved dark theme never flashes light.
applyTheme(savedTheme());
document.title = APP_NAME;

// One app, two pages, chosen by the path in the address bar: the product at
// /app, the marketing website everywhere else. The dev server answers every
// path with index.html, so both arrive here.
function isProductPath(path: string): boolean {
  return path === PRODUCT_PATH || path.startsWith(`${PRODUCT_PATH}/`);
}

const page: JSX.Element = isProductPath(window.location.pathname) ? <App /> : <Site />;

const container: HTMLElement | null = document.getElementById("root");
if (container === null) {
  throw new Error('index.html has no <div id="root">');
}
const root: Root = createRoot(container);
// StrictMode runs extra checks during development (it renders components
// twice to catch side effects); it does nothing in the built app.
root.render(<StrictMode>{page}</StrictMode>);
