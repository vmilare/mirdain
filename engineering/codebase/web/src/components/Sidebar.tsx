import { useState } from "react";
import type { ChangeEvent, JSX } from "react";
import i18next from "i18next";
import { APP_NAME } from "../../../src/config/app.ts";
import type { Initiative } from "../../../src/domain/initiative.ts";
import { LANGUAGES, saveLanguage } from "../i18n.ts";
import type { Language } from "../i18n.ts";
import { useText } from "../react-helpers.ts";
import type { State, Text } from "../react-helpers.ts";
import { applyTheme, savedTheme, saveTheme, THEMES } from "../theme.ts";
import type { Theme } from "../theme.ts";
import type { Wire } from "../wire.ts";

export interface SidebarProps {
  initiatives: Wire<Initiative[]>;
  openId: string;
  onOpen: (initiativeId: string) => void;
  userName: string;
  onUserNameChange: (name: string) => void;
}

// The left column, after the approved mock: the brand, the cases, and at the
// bottom who is working plus their language and theme. Below 860px wide,
// styles.css turns it into a bar across the top.
export function Sidebar(props: SidebarProps): JSX.Element {
  return (
    <aside className="side">
      <Brand />
      <CaseNav initiatives={props.initiatives} openId={props.openId} onOpen={props.onOpen} />
      <Preferences userName={props.userName} onUserNameChange={props.onUserNameChange} />
    </aside>
  );
}

// Both symbol files ship as they are (brand rule: no recolouring); CSS shows
// the reversed one on dark backgrounds. alt="" because the name follows.
function Brand(): JSX.Element {
  return (
    <div className="brand">
      <img className="brand-mark on-light" src="/brand/mirdain-symbol.svg" alt="" />
      <img className="brand-mark on-dark" src="/brand/mirdain-symbol-reversed.svg" alt="" />
      <span>{APP_NAME}</span>
    </div>
  );
}

interface CaseNavProps {
  initiatives: Wire<Initiative[]>;
  openId: string;
  onOpen: (initiativeId: string) => void;
}

function CaseNav(props: CaseNavProps): JSX.Element {
  const { t }: Text = useText();
  return (
    <nav className="nav" aria-label={t("app.cases")}>
      <span className="nav-title">{t("app.cases")}</span>
      {props.initiatives.map(
        (initiative: Wire<Initiative>): JSX.Element => (
          <button
            key={initiative.id}
            type="button"
            className="nav-item"
            // aria-current tells screen readers (and our CSS) which case is open.
            aria-current={initiative.id === props.openId ? "page" : undefined}
            onClick={(): void => props.onOpen(initiative.id)}
          >
            {initiative.name}
          </button>
        ),
      )}
    </nav>
  );
}

interface PreferencesProps {
  userName: string;
  onUserNameChange: (name: string) => void;
}

function Preferences(props: PreferencesProps): JSX.Element {
  const { t, language }: Text = useText();
  const [theme, setTheme]: State<Theme> = useState<Theme>(savedTheme());

  function changeLanguage(event: ChangeEvent<HTMLSelectElement>): void {
    const next: Language = event.target.value === "pt-BR" ? "pt-BR" : "en";
    saveLanguage(next);
    void i18next.changeLanguage(next);
  }

  function changeTheme(next: Theme): void {
    setTheme(next);
    saveTheme(next);
    applyTheme(next);
  }

  return (
    <div className="side-foot">
      <label className="field">
        <span>{t("app.yourName")}</span>
        <span className="who">
          <span className="avatar" aria-hidden="true">
            {initialsOf(props.userName)}
          </span>
          <input
            value={props.userName}
            placeholder={t("app.yourNamePlaceholder")}
            onChange={(event: ChangeEvent<HTMLInputElement>): void => props.onUserNameChange(event.target.value)}
          />
        </span>
      </label>
      <label className="field">
        <span>{t("app.language")}</span>
        <select value={language} onChange={changeLanguage}>
          {LANGUAGES.map(
            (option: Language): JSX.Element => (
              <option key={option} value={option}>
                {t(`languageName.${option}`)}
              </option>
            ),
          )}
        </select>
      </label>
      <div className="field">
        <span>{t("app.theme")}</span>
        <span className="seg" role="group" aria-label={t("app.theme")}>
          {THEMES.map(
            (option: Theme): JSX.Element => (
              <button key={option} type="button" aria-pressed={theme === option} onClick={(): void => changeTheme(option)}>
                {t(`theme.${option}`)}
              </button>
            ),
          )}
        </span>
      </div>
    </div>
  );
}

// "Ana Souza" → "AS"; "ana" → "A"; "" → "?".
function initialsOf(name: string): string {
  const words: string[] = name.trim().split(/\s+/);
  let initials: string = "";
  for (const word of words.slice(0, 2)) {
    initials += word.charAt(0).toUpperCase();
  }
  return initials === "" ? "?" : initials;
}
