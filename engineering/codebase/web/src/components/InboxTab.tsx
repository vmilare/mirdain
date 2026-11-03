import type { JSX } from "react";
import type { Insight, Suggestion } from "../../../src/domain/suggestion.ts";
import { fetchInsights } from "../api.ts";
import { formatDate } from "../format.ts";
import { useLoader, useText } from "../react-helpers.ts";
import type { Loaded, Text } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";
import { SuggestionCard } from "./SuggestionCard.tsx";

export interface InboxTabProps {
  initiativeId: string;
  pending: Wire<Suggestion[]>;
  userName: string;
  refreshKey: number;
  onChanged: () => void;
}

// F21: what Claude proposed, waiting for a person's decision, and below it
// the items already accepted, each with its owner.
export function InboxTab(props: InboxTabProps): JSX.Element {
  const { t, language }: Text = useText();
  const insights: Loaded<Wire<Insight[]>> = useLoader(
    (): Promise<Wire<Insight[]>> => fetchInsights(props.initiativeId),
    `${props.initiativeId}:${props.refreshKey}`,
  );

  return (
    <div>
      {props.pending.length === 0 && <p className="muted">{t("inbox.empty")}</p>}
      <div className="card-grid">
        {props.pending.map(
          (suggestion: Wire<Suggestion>): JSX.Element => (
            <SuggestionCard
              key={suggestion.id}
              suggestion={suggestion}
              userName={props.userName}
              onDecided={props.onChanged}
            />
          ),
        )}
      </div>

      {insights.data !== null && insights.data.length > 0 && (
        <section>
          <h2>{t("inbox.accepted")}</h2>
          <ul className="insights">
            {insights.data.map(
              (insight: Wire<Insight>): JSX.Element => (
                <li key={insight.id}>
                  <span className="chip">{t(`inbox.category.${insight.category}`)}</span> <strong>{insight.title}</strong>{" "}
                  <span className="muted small">
                    {insight.owner} · {formatDate(insight.acceptedOn, language)}
                  </span>
                  <p className="small">{insight.detail}</p>
                </li>
              ),
            )}
          </ul>
        </section>
      )}
    </div>
  );
}
