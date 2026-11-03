import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { APP_NAME } from "../../src/config/app.ts";
import { App } from "./App.tsx";
import { savedLanguage, setUpTranslations } from "./i18n.ts";
import "./styles.css";

// The browser starts here (web/index.html loads this file).
setUpTranslations(savedLanguage());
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
