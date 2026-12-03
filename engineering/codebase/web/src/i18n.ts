import { APP_NAME } from "../../src/config/app.ts";
import i18next from "i18next";
import { initReactI18next } from "react-i18next";
import en from "../locales/en.json" with { type: "json" };
import ptBR from "../locales/pt-BR.json" with { type: "json" };

// Every piece of text the user sees comes from web/locales/*.json
// (CLAUDE.md, "Language and locale"). English is the default.

export type Language = "en" | "pt-BR";

export const LANGUAGES: Language[] = ["en", "pt-BR"];

const STORAGE_KEY: string = "language";

// The browser remembers the choice. Storage can be blocked (private window),
// so failures fall back to English instead of breaking the page.
export function savedLanguage(): Language {
  try {
    const saved: string | null = localStorage.getItem(STORAGE_KEY);
    if (saved === "pt-BR") {
      return "pt-BR";
    }
  } catch (error: unknown) {
    // Storage unavailable: use the default.
  }
  return "en";
}

export function saveLanguage(language: Language): void {
  try {
    localStorage.setItem(STORAGE_KEY, language);
  } catch (error: unknown) {
    // Storage unavailable: the choice lasts until the page reloads.
  }
}

// Used by the app's sidebar and the website's header: remember the choice,
// then re-render every translated text.
export function switchLanguage(language: Language): void {
  saveLanguage(language);
  void i18next.changeLanguage(language);
}

export function setUpTranslations(language: Language): void {
  void i18next.use(initReactI18next).init({
    resources: {
      en: { translation: en },
      "pt-BR": { translation: ptBR },
    },
    lng: language,
    fallbackLng: "en",
    // React already escapes text it puts on the page. {{app}} is always
    // the product's name, from its one constant, so a text can say it
    // without each screen passing it in.
    interpolation: { escapeValue: false, defaultVariables: { app: APP_NAME } },
    // The files are bundled, so there's nothing to wait for.
    initAsync: false,
  });
}
