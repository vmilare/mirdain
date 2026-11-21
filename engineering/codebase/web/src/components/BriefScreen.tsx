import { useState } from "react";
import type { JSX } from "react";
import type { Brief, BriefQuestion } from "../../../src/domain/brief.ts";
import type { User } from "../../../src/domain/portfolio.ts";
import type { FeatureView } from "../../../src/service/portfolio-service.ts";
import { fetchBrief } from "../api.ts";
import { useLoader, useText } from "../react-helpers.ts";
import type { Loaded, State, Text } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";
import { AnswerField } from "./AnswerField.tsx";
import { BarPanel } from "./BarPanel.tsx";
import { ChangeSection, ResearchSection } from "./BriefFiles.tsx";
import { MetricsSection } from "./MetricsSection.tsx";
import { MissingSection } from "./MissingSection.tsx";

// A feature's brief (PRD 03), the first step of its journey: what's already
// known (read-only), the core answers, the bar, and the optional change and
// research. Every answer keeps its history.

// The core, in the screen's order. The change's description sits with its
// screens (BriefFiles.tsx).
const CORE_QUESTIONS: BriefQuestion[] = ["customer", "need", "value", "ask"];

export interface BriefScreenProps {
  view: Wire<FeatureView>;
  companyName: string | null;
  user: Wire<User>;
  // Something changed: the journey checks again whether the brief is done.
  onChanged: () => void;
}

export function BriefScreen(props: BriefScreenProps): JSX.Element {
  const { t }: Text = useText();
  const featureId: string = props.view.feature.id;
  // One counter for the whole brief: each section's data reloads when it
  // changes, so a change in one section shows in every other.
  const [round, setRound]: State<number> = useState<number>(0);
  const loaded: Loaded<Wire<Brief>> = useLoader((): Promise<Wire<Brief>> => fetchBrief(featureId), `brief:${featureId}:${round}`);

  function changed(): void {
    setRound((previous: number): number => previous + 1);
    props.onChanged();
  }

  if (loaded.error !== null) {
    return <p className="error">{t("app.error", { message: loaded.error })}</p>;
  }
  if (loaded.data === null) {
    return <p className="muted">{t("app.loading")}</p>;
  }
  const brief: Wire<Brief> = loaded.data;

  return (
    <div className="stack brief">
      <KnownSection view={props.view} companyName={props.companyName} />
      <section className="panel stack-tight">
        <div>
          <h2>{t("brief.core")}</h2>
          <p className="small muted">{t("brief.coreSub")}</p>
        </div>
        {CORE_QUESTIONS.map(
          (question: BriefQuestion): JSX.Element => (
            <AnswerField
              key={question}
              featureId={featureId}
              question={question}
              answer={brief.answers[question]}
              onSaved={changed}
            />
          ),
        )}
        <BarPanel
          featureId={featureId}
          initiativeId={props.view.feature.initiativeId}
          justification={brief.answers.justification}
          round={round}
          onChanged={changed}
        />
      </section>
      <ChangeSection featureId={featureId} description={brief.answers.change} round={round} onChanged={changed} onDescriptionSaved={changed} />
      <ResearchSection featureId={featureId} initiativeId={props.view.feature.initiativeId} user={props.user} round={round} onChanged={changed} />
      <MissingSection featureId={featureId} initiativeId={props.view.feature.initiativeId} user={props.user} round={round} onChanged={changed} />
    </div>
  );
}

interface KnownSectionProps {
  view: Wire<FeatureView>;
  companyName: string | null;
}

// R2: what the brief doesn't ask, because the company and the product
// already told us. Read-only.
function KnownSection(props: KnownSectionProps): JSX.Element {
  const { t }: Text = useText();
  return (
    <section className="panel stack-tight">
      <div>
        <h2>{t("brief.known")}</h2>
        <p className="small muted">{t("brief.knownSub")}</p>
      </div>
      <dl className="dl">
        <dt>{t("brief.company")}</dt>
        <dd>{props.companyName ?? t("brief.standardTemplate")}</dd>
        <dt>{t("brief.product")}</dt>
        <dd>
          {props.view.product.name}
          {props.view.product.description !== "" && <span className="muted"> · {props.view.product.description}</span>}
        </dd>
      </dl>
      <MetricsSection productId={props.view.product.id} />
    </section>
  );
}
