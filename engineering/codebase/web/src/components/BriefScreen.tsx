import { useState } from "react";
import type { JSX } from "react";
import type { Brief, BriefQuestion } from "../../../src/domain/brief.ts";
import type { MetricCardName, User } from "../../../src/domain/portfolio.ts";
import type { FeatureView } from "../../../src/service/portfolio-service.ts";
import { fetchBrief, saveTargets } from "../api.ts";
import { formatDate } from "../format.ts";
import { ANCHORS } from "../jump.ts";
import { messageOf, useCanEdit, useLoader, useText } from "../react-helpers.ts";
import type { Loaded, State, Text } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";
import { AnswerField } from "./AnswerField.tsx";
import { BarPanel } from "./BarPanel.tsx";
import { ChangeSection, ResearchSection } from "./BriefFiles.tsx";
import { MetricsSection } from "./MetricsSection.tsx";
import { MissingSection } from "./MissingSection.tsx";
import { PanelHead } from "./PanelHead.tsx";

// A feature's brief (PRD 03), the first step of its journey: the idea as it
// was proposed, what's already known (read-only), the core answers, the bar,
// and the optional change and research. Every answer keeps its history. The
// idea was a step of its own until 2026-11-30 (decision log).

// The core, split by the question each panel asks (founder, 2026-11-30):
// the impact (who, what problem, why they'd choose it), then the ask, beside
// the bar it's judged against. The change's description sits with its
// screens (BriefFiles.tsx).
const IMPACT_QUESTIONS: BriefQuestion[] = ["customer", "need", "value"];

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
      <IdeaSection view={props.view} companyName={props.companyName} />
      <TargetsSection view={props.view} targets={brief.targets.current?.metrics ?? []} onTargetsSaved={changed} />
      <section className="panel stack-tight">
        <PanelHead eyebrow={t("brief.panel.impact.eyebrow")} title={t("brief.panel.impact.title")} lead={t("brief.panel.impact.lead")} />
        {IMPACT_QUESTIONS.map(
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
      </section>
      <section className="panel stack-tight">
        <PanelHead eyebrow={t("brief.panel.ask.eyebrow")} title={t("brief.panel.ask.title")} lead={t("brief.panel.ask.lead")} />
        <AnswerField featureId={featureId} question="ask" answer={brief.answers.ask} onSaved={changed} />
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

interface IdeaSectionProps {
  view: Wire<FeatureView>;
  // null before company setup.
  companyName: string | null;
}

// The idea as it was proposed (its name, what changes, who proposed it),
// and where it lives: the product and the company (R2), read-only.
function IdeaSection(props: IdeaSectionProps): JSX.Element {
  const { t, language }: Text = useText();
  const feature: Wire<FeatureView>["feature"] = props.view.feature;
  const product: Wire<FeatureView>["product"] = props.view.product;
  return (
    <section className="panel stack-tight">
      {/* The one panel whose title isn't a question: it names what the rest
          of the brief asks about. */}
      <PanelHead eyebrow={t("brief.idea.eyebrow")} title={feature.name} lead={null} />
      {feature.description === "" ? <p className="muted">{t("brief.idea.noDescription")}</p> : <p>{feature.description}</p>}
      <dl className="dl small">
        <dt>{t("brief.product")}</dt>
        <dd>
          {product.name}
          {product.description !== "" && <span className="muted"> · {product.description}</span>}
        </dd>
        <dt>{t("brief.company")}</dt>
        <dd>{props.companyName ?? t("brief.standardTemplate")}</dd>
      </dl>
      <p className="small muted">{t("brief.idea.proposedBy", { name: feature.createdBy, date: formatDate(feature.createdOn, language) })}</p>
    </section>
  );
}

interface TargetsSectionProps {
  view: Wire<FeatureView>;
  // The metrics the feature aims to improve, most important first.
  targets: MetricCardName[];
  onTargetsSaved: () => void;
}

// The brief's first task (R11; decision log, 2026-11-30): on the product's
// metric cards, the PM picks what the feature aims to improve. The header
// asks the question; each click saves.
function TargetsSection(props: TargetsSectionProps): JSX.Element {
  const { t }: Text = useText();
  const canEdit: boolean = useCanEdit();
  const [error, setError]: State<string> = useState<string>("");

  async function save(metrics: MetricCardName[]): Promise<void> {
    try {
      await saveTargets(props.view.feature.id, metrics);
      setError("");
      props.onTargetsSaved();
    } catch (caught: unknown) {
      setError(messageOf(caught));
    }
  }

  return (
    <section className="panel stack-tight" id={ANCHORS.targets}>
      <PanelHead
        eyebrow={t("brief.panel.targets.eyebrow")}
        title={canEdit ? t("brief.panel.targets.title") : t("brief.panel.targets.titleRead")}
        lead={canEdit ? t("brief.panel.targets.lead", { product: props.view.product.name }) : null}
      />
      <MetricsSection
        productId={props.view.product.id}
        picking={{ chosen: props.targets, onChange: (metrics: MetricCardName[]): void => void save(metrics) }}
      />
      {error !== "" && <p className="error small">{error}</p>}
    </section>
  );
}
