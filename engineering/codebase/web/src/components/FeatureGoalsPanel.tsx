import { useState } from "react";
import type { ChangeEvent, JSX } from "react";
import type { CompanyGoal } from "../../../src/domain/company-goals.ts";
import type { MetricReading } from "../../../src/model/company/goals.ts";
import type { FeatureGoals, GoalEffectCell } from "../../../src/service/company-goals-service.ts";
import { fetchFeatureGoals, reviewFeatureGoal } from "../api.ts";
import { formatDate, formatMonth } from "../format.ts";
import { messageOf, useLoader, useText } from "../react-helpers.ts";
import type { Loaded, State, Text } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";
import { AlignmentChip, GoalTitle, goalValue } from "./goal-views.tsx";

// A feature against the company's goals (founder, 2026-12-04): its base
// case on the company's pro forma, goal by goal. When it works against a
// goal, the PM reviews it (why it's still worth doing, or what will
// change); the pitch can't be frozen until every such goal is reviewed.
// Shown once the case can run.

export function FeatureGoalsPanel(props: { featureId: string; canReview: boolean; onChanged: () => void }): JSX.Element | null {
  const { t }: Text = useText();
  const [round, setRound]: State<number> = useState<number>(0);
  const loaded: Loaded<Wire<FeatureGoals>> = useLoader((): Promise<Wire<FeatureGoals>> => fetchFeatureGoals(props.featureId), `feature-goals:${props.featureId}:${round}`);
  const result: Wire<FeatureGoals> | null = loaded.data;
  if (result === null || result.state !== "checked") {
    return null;
  }

  function reviewed(): void {
    setRound((previous: number): number => previous + 1);
    props.onChanged();
  }

  return (
    <section className="panel stack-tight no-print">
      <div>
        <h2>{t("featureGoals.title")}</h2>
        <p className="small muted">{t("featureGoals.sub")}</p>
      </div>
      {result.needsReview && <p className="notice small">{t("featureGoals.needsReview")}</p>}
      <ul className="list-plain stack-tight">
        {result.cells.map((cell: Wire<GoalEffectCell>): JSX.Element | null => {
          const goal: Wire<CompanyGoal> | undefined = result.goals.find((item: Wire<CompanyGoal>): boolean => item.id === cell.goalId);
          if (goal === undefined) {
            return null;
          }
          return <GoalLine key={cell.goalId} featureId={props.featureId} goal={goal} cell={cell} canReview={props.canReview} onReviewed={reviewed} />;
        })}
      </ul>
    </section>
  );
}

function GoalLine(props: { featureId: string; goal: Wire<CompanyGoal>; cell: Wire<GoalEffectCell>; canReview: boolean; onReviewed: () => void }): JSX.Element {
  const { t, language }: Text = useText();
  const review: Wire<GoalEffectCell>["review"] = props.cell.review;
  return (
    <li className="goal-card stack-tight">
      <div className="goal-line-head">
        <GoalTitle goal={props.goal} />
        <AlignmentChip alignment={props.cell.effect.alignment} />
      </div>
      <p className="small">{effectText(props.goal, props.cell, t, language)}</p>
      {props.cell.effect.alignment === "against" && review !== null && (
        <>
          <blockquote className="decision-quote">{review.text}</blockquote>
          <p className="small muted">{t("featureGoals.reviewedBy", { name: review.writtenBy, date: formatDate(review.writtenOn, language) })}</p>
        </>
      )}
      {props.cell.effect.alignment === "against" && props.canReview && <ReviewForm featureId={props.featureId} goalId={props.goal.id} hasReview={review !== null} onSaved={props.onReviewed} />}
    </li>
  );
}

// "Without the feature: R$ 79M in Dec 2027. With it: R$ 77M."
function effectText(goal: Wire<CompanyGoal>, cell: Wire<GoalEffectCell>, t: Text["t"], language: Text["language"]): string {
  const without: Wire<MetricReading> | null = cell.effect.without;
  const withFeature: Wire<MetricReading> | null = cell.effect.with;
  if (without === null || withFeature === null) {
    return t("featureGoals.noReading");
  }
  return t("featureGoals.effect", {
    without: readingValue(goal, without, t, language),
    with: readingValue(goal, withFeature, t, language),
    month: formatMonth(withFeature.month, language),
  });
}

function readingValue(goal: Wire<CompanyGoal>, reading: Wire<MetricReading>, t: Text["t"], language: Text["language"]): string {
  return reading.value === null ? t("companyGoals.noEnd") : goalValue(goal.fact.metric, reading.value, t, language);
}

function ReviewForm(props: { featureId: string; goalId: number; hasReview: boolean; onSaved: () => void }): JSX.Element {
  const { t }: Text = useText();
  const [text, setText]: State<string> = useState<string>("");
  const [open, setOpen]: State<boolean> = useState<boolean>(!props.hasReview);
  const [error, setError]: State<string> = useState<string>("");

  function save(): void {
    reviewFeatureGoal(props.featureId, props.goalId, text)
      .then((): void => {
        setText("");
        setOpen(false);
        setError("");
        props.onSaved();
      })
      .catch((caught: unknown): void => setError(messageOf(caught)));
  }

  if (!open) {
    return (
      <div className="actions">
        <button type="button" onClick={(): void => setOpen(true)}>
          {t("featureGoals.reviewAgain")}
        </button>
      </div>
    );
  }
  return (
    <div className="stack-tight">
      <label className="field">
        <span>{t("featureGoals.reviewLabel")}</span>
        <textarea rows={3} value={text} placeholder={t("featureGoals.reviewPlaceholder")} onChange={(event: ChangeEvent<HTMLTextAreaElement>): void => setText(event.target.value)} />
      </label>
      <div className="actions">
        <button type="button" className="primary" disabled={text.trim() === ""} onClick={save}>
          {t("featureGoals.saveReview")}
        </button>
      </div>
      {error !== "" && <p className="error small">{error}</p>}
    </div>
  );
}
