// Light or dark look. "system" follows the computer's setting; "light" and
// "dark" override it. styles.css does the work: it reads the data-theme
// attribute on <html>, so switching only changes that one attribute.

export type Theme = "system" | "light" | "dark";

export const THEMES: Theme[] = ["system", "light", "dark"];

const STORAGE_KEY: string = "theme";

// Same rule as the language: storage can be blocked, so fall back quietly.
export function savedTheme(): Theme {
  try {
    const saved: string | null = localStorage.getItem(STORAGE_KEY);
    if (saved === "light" || saved === "dark") {
      return saved;
    }
  } catch (error: unknown) {
    // Storage unavailable: follow the system.
  }
  return "system";
}

export function saveTheme(theme: Theme): void {
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch (error: unknown) {
    // Storage unavailable: the choice lasts until the page reloads.
  }
}

// No attribute means "follow the system" (the CSS media query decides).
export function applyTheme(theme: Theme): void {
  const root: HTMLElement = document.documentElement;
  if (theme === "system") {
    root.removeAttribute("data-theme");
  } else {
    root.setAttribute("data-theme", theme);
  }
}
