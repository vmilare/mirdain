import { useState } from "react";
import type { JSX } from "react";
import type { Initiative } from "../../src/domain/initiative.ts";
import { fetchInitiatives } from "./api.ts";
import { CaseScreen } from "./components/CaseScreen.tsx";
import { Sidebar } from "./components/Sidebar.tsx";
import { savedUserName, saveUserName, useLoader, useText } from "./react-helpers.ts";
import type { Loaded, State, Text } from "./react-helpers.ts";
import type { Wire } from "./wire.ts";

// The whole page: the sidebar (brand, cases, you) beside the open case.
export function App(): JSX.Element {
  const { t }: Text = useText();
  const initiatives: Loaded<Wire<Initiative[]>> = useLoader(fetchInitiatives, "initiatives");
  const [chosenId, setChosenId]: State<string> = useState<string>("");
  const [userName, setUserName]: State<string> = useState<string>(savedUserName());

  function changeUserName(name: string): void {
    setUserName(name);
    saveUserName(name);
  }

  // Until the user picks one, open the first case.
  const list: Wire<Initiative[]> = initiatives.data ?? [];
  const firstId: string = list[0]?.id ?? "";
  const openId: string = chosenId === "" ? firstId : chosenId;

  return (
    <div className="shell">
      <Sidebar
        initiatives={list}
        openId={openId}
        onOpen={setChosenId}
        userName={userName}
        onUserNameChange={changeUserName}
      />
      <main className="work">
        <div className="page">
          {initiatives.error !== null && <p className="error">{t("app.error", { message: initiatives.error })}</p>}
          {initiatives.data === null && initiatives.error === null && <p className="muted">{t("app.loading")}</p>}
          {initiatives.data !== null && openId === "" && <p>{t("app.noInitiatives")}</p>}
          {openId !== "" && <CaseScreen key={openId} initiativeId={openId} userName={userName.trim()} />}
        </div>
      </main>
    </div>
  );
}
