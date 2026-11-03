import "i18next";
import type en from "../locales/en.json" with { type: "json" };

// Tells i18next the shape of our translations, so t("tabs.inbox") is checked
// by TypeScript: a missing or misspelled key is a type error, not raw key
// text on the screen. English is the reference; a test keeps pt-BR in step.
declare module "i18next" {
  interface CustomTypeOptions {
    resources: { translation: typeof en };
  }
}
