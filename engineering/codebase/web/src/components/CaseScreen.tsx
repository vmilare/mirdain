import { useState } from "react";
import type { JSX } from "react";
import type { Suggestion } from "../../../src/domain/suggestion.ts";
import type { CaseView } from "../../../src/service/case-service.ts";
import { fetchCase, fetchSuggestions } from "../api.ts";
import { useLoader, useText } from "../react-helpers.ts";
import type { Loaded, State, Text } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";
import { AssumptionsTab } from "./AssumptionsTab.tsx";
import { DefendTab } from "./DefendTab.tsx";
import { InboxTab } from "./InboxTab.tsx";
import { PnlTab } from "./PnlTab.tsx";
import { TrackTab } from "./TrackTab.tsx";

type Tab = "assumptions" | "inbox" | "pnl" | "defend" | "track";

// In the order the PM works: build, review AI input, see the P&L, prepare
// for the CFO, then track what happens after approval.
const TABS: Tab[] = ["assumptions", "inbox", "pnl", "defend", "track"];

export interface CaseScreenProps {
  initiativeId: string;
  userName: string;
}

// One case: its question, its settings, and one tab per step of the work.
export function CaseScreen(props: CaseScreenProps): JSX.Element {
  const { t }: Text = useText();
  const [tab, setTab]: State<Tab> = useState<Tab>("assumptions");
  // Bumped after every change, so every tab reloads what it shows.
  const [changes, setChanges]: State<number> = useState<number>(0);
  const caseView: Loaded<Wire<CaseView>> = useLoader(
    (): Promise<Wire<CaseView>> => fetchCase(props.initiativeId),
    `${props.initiativeId}:${changes}`,
  );
  const pending: Loaded<Wire<Suggestion[]>> = useLoader(
    (): Promise<Wire<Suggestion[]>> => fetchSuggestions(props.initiativeId, "pending"),
    `${props.initiativeId}:${changes}`,
  );

  function onChanged(): void {
    setChanges((previous: number): number => previous + 1);
  }

  if (caseView.error !== null) {
    return <p className="error">{t("app.error", { message: caseView.error })}</p>;
  }
  if (caseView.data === null) {
    return <p>{t("app.loading")}</p>;
  }
  const view: Wire<CaseView> = caseView.data;
  const pendingCount: number = pending.data?.length ?? 0;

  return (
    <section>
      <div className="case-header">
        <p className="eyebrow">{t("case.question")}</p>
        <h1>{view.initiative.question}</h1>
        <p className="muted">
          {t("case.settings", {
            horizon: view.initiative.horizonMonths,
            launch: view.initiative.launchMonth,
            target: view.initiative.targetPaybackMonth,
          })}
        </p>
        {view.missing.length > 0 && <p className="warning">{t("case.missing", { count: view.missing.length })}</p>}
      </div>

      <nav className="tabs" role="tablist">
        {TABS.map(
          (name: Tab): JSX.Element => (
            <button
              key={name}
              role="tab"
              aria-selected={tab === name}
              className={tab === name ? "tab active" : "tab"}
              onClick={(): void => setTab(name)}
            >
              {t(`tabs.${name}`)}
              {name === "inbox" && pendingCount > 0 && <span className="badge">{pendingCount}</span>}
            </button>
          ),
        )}
      </nav>

      {tab === "assumptions" && (
        <AssumptionsTab initiativeId={props.initiativeId} view={view} userName={props.userName} onChanged={onChanged} />
      )}
      {tab === "inbox" && (
        <InboxTab
          initiativeId={props.initiativeId}
          pending={pending.data ?? []}
          userName={props.userName}
          refreshKey={changes}
          onChanged={onChanged}
        />
      )}
      {tab === "pnl" && <PnlTab initiativeId={props.initiativeId} view={view} refreshKey={changes} />}
      {tab === "defend" && <DefendTab initiativeId={props.initiativeId} view={view} refreshKey={changes} />}
      {tab === "track" && (
        <TrackTab
          initiativeId={props.initiativeId}
          view={view}
          userName={props.userName}
          refreshKey={changes}
          onChanged={onChanged}
        />
      )}
    </section>
  );
}
