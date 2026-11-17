import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { APP_NAME } from "../../src/config/app.ts";
import { App } from "./App.tsx";
import { savedLanguage, setUpTranslations } from "./i18n.ts";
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

const container: HTMLElement | null = document.getElementById("root");
if (container === null) {
  throw new Error('index.html has no <div id="root">');
}
const root: Root = createRoot(container);
// StrictMode runs extra checks during development (it renders components
// twice to catch side effects); it does nothing in the built app.
root.render(
  <StrictMode>
    <App />
  </StrictMode>,
);
