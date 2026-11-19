import { createContext, useContext, useEffect, useState } from "react";
import type { Context } from "react";
import type { Dispatch, SetStateAction } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import type { Language } from "./i18n.ts";

// Small helpers that keep components short and fully annotated.

// What useState returns: the current value and the function that changes it.
// The alias lets us annotate `const [value, setValue]: State<string> = ...`.
export type State<T> = [T, Dispatch<SetStateAction<T>>];

export type Translate = TFunction<"translation", undefined>;

export interface Text {
  t: Translate;
  language: Language;
}

// The translation function and the current language, for any component.
export function useText(): Text {
  const translation: ReturnType<typeof useTranslation> = useTranslation();
  const language: Language = translation.i18n.language === "pt-BR" ? "pt-BR" : "en";
  return { t: translation.t, language: language };
}

export interface Loaded<T> {
  data: T | null;
  error: string | null;
  // Loads again, e.g. after the user saved a change.
  reload: () => void;
}

// Loads data when a component appears and whenever `key` changes.
// Answers that arrive after the component moved on are ignored, so a slow
// response can't overwrite a newer one.
export function useLoader<T>(load: () => Promise<T>, key: string): Loaded<T> {
  const [data, setData]: State<T | null> = useState<T | null>(null);
  const [error, setError]: State<string | null> = useState<string | null>(null);
  const [round, setRound]: State<number> = useState<number>(0);

  useEffect((): (() => void) => {
    let stale: boolean = false;
    load()
      .then((result: T): void => {
        if (!stale) {
          setData(result);
          setError(null);
        }
      })
      .catch((caught: unknown): void => {
        if (!stale) {
          setError(messageOf(caught));
        }
      });
    // React calls this before running the effect again or removing the component.
    return (): void => {
      stale = true;
    };
    // `load` is a new function on every render; `key` says when to reload.
  }, [key, round]);

  return { data: data, error: error, reload: (): void => setRound((previous: number): number => previous + 1) };
}

// Can the signed-in person change anything? Finance only reads (decision
// log, 2026-11-18); the API refuses its changes anyway (403), so hiding the
// controls is about not offering what won't work.
//
// A context is a value that a component high up provides once and any
// component below it reads, without passing it through every props list in
// between. App.tsx provides it around the workspace; useCanEdit() reads it.
// The `true` here is only the value outside any provider (in tests).
export const CanEditContext: Context<boolean> = createContext<boolean>(true);

export function useCanEdit(): boolean {
  return useContext(CanEditContext);
}

export function messageOf(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}

// The user's name signs every change ("changed by", "decided by"). It's a
// per-browser convenience, so localStorage is fine; failures are ignored.
const NAME_KEY: string = "userName";

export function savedUserName(): string {
  try {
    return localStorage.getItem(NAME_KEY) ?? "";
  } catch (error: unknown) {
    return "";
  }
}

export function saveUserName(name: string): void {
  try {
    localStorage.setItem(NAME_KEY, name);
  } catch (error: unknown) {
    // Storage unavailable: the name lasts until the page reloads.
  }
}
