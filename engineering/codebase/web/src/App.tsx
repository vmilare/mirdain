import { useState } from "react";
import type { ChangeEvent, JSX } from "react";
import i18next from "i18next";
import { APP_NAME } from "../../src/config/app.ts";
import type { Initiative } from "../../src/domain/initiative.ts";
import { fetchInitiatives } from "./api.ts";
import { CaseScreen } from "./components/CaseScreen.tsx";
import { LANGUAGES, saveLanguage } from "./i18n.ts";
import type { Language } from "./i18n.ts";
import { savedUserName, saveUserName, useLoader, useText } from "./react-helpers.ts";
import type { Loaded, State, Text } from "./react-helpers.ts";
import type { Wire } from "./wire.ts";

// The whole page: a top bar (case, your name, language) and the open case.
export function App(): JSX.Element {
  const { t, language }: Text = useText();
  const initiatives: Loaded<Wire<Initiative[]>> = useLoader(fetchInitiatives, "initiatives");
  const [chosenId, setChosenId]: State<string> = useState<string>("");
  const [userName, setUserName]: State<string> = useState<string>(savedUserName());

  function changeLanguage(event: ChangeEvent<HTMLSelectElement>): void {
    const next: Language = event.target.value === "pt-BR" ? "pt-BR" : "en";
    saveLanguage(next);
    void i18next.changeLanguage(next);
  }

  function changeUserName(event: ChangeEvent<HTMLInputElement>): void {
    setUserName(event.target.value);
    saveUserName(event.target.value);
  }

  // Until the user picks one, open the first case.
  const list: Wire<Initiative[]> = initiatives.data ?? [];
  const firstId: string = list[0]?.id ?? "";
  const openId: string = chosenId === "" ? firstId : chosenId;

  return (
    <div className="page">
      <header className="topbar">
        <span className="brand">{APP_NAME}</span>
        <label className="field-inline">
          {t("app.case")}
          <select value={openId} onChange={(event: ChangeEvent<HTMLSelectElement>): void => setChosenId(event.target.value)}>
            {list.map(
              (initiative: Wire<Initiative>): JSX.Element => (
                <option key={initiative.id} value={initiative.id}>
                  {initiative.name}
                </option>
              ),
            )}
          </select>
        </label>
        <label className="field-inline">
          {t("app.yourName")}
          <input value={userName} placeholder={t("app.yourNamePlaceholder")} onChange={changeUserName} />
        </label>
        <label className="field-inline">
          {t("app.language")}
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
      </header>

      <main className="content">
        {initiatives.error !== null && <p className="error">{t("app.error", { message: initiatives.error })}</p>}
        {initiatives.data === null && initiatives.error === null && <p>{t("app.loading")}</p>}
        {initiatives.data !== null && openId === "" && <p>{t("app.noInitiatives")}</p>}
        {openId !== "" && <CaseScreen key={openId} initiativeId={openId} userName={userName.trim()} />}
      </main>
    </div>
  );
}
