import type { JSX } from "react";
import type { Brief, BriefQuestion } from "../../../src/domain/brief.ts";
import type { User } from "../../../src/domain/portfolio.ts";
import type { FeatureView } from "../../../src/service/portfolio-service.ts";
import { fetchBrief } from "../api.ts";
import { useLoader, useText } from "../react-helpers.ts";
import type { Loaded, Text } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";
import { AnswerField } from "./AnswerField.tsx";
import { BarPanel } from "./BarPanel.tsx";
import { ChangeSection, ResearchSection } from "./BriefFiles.tsx";
import { MetricsSection } from "./MetricsSection.tsx";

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
}

export function BriefScreen(props: BriefScreenProps): JSX.Element {
  const { t }: Text = useText();
  const featureId: string = props.view.feature.id;
  const loaded: Loaded<Wire<Brief>> = useLoader((): Promise<Wire<Brief>> => fetchBrief(featureId), `brief:${featureId}`);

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
              onSaved={loaded.reload}
            />
          ),
        )}
        <BarPanel featureId={featureId} user={props.user} />
      </section>
      <ChangeSection featureId={featureId} description={brief.answers.change} onDescriptionSaved={loaded.reload} />
      <ResearchSection featureId={featureId} initiativeId={props.view.feature.initiativeId} user={props.user} />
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
