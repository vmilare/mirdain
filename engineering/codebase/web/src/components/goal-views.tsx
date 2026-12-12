import type { JSX } from "react";
import type { CompanyGoal, PaybackTarget } from "../../../src/domain/company-goals.ts";
import { GOAL_UNITS } from "../../../src/model/company/goals.ts";
import type { Alignment, GoalCheck, GoalFact, MetricReading } from "../../../src/model/company/goals.ts";
import type { AlignmentRow, GoalEffectCell } from "../../../src/service/company-goals-service.ts";
import { formatCount, formatMoneyCompact, formatMonth, formatPercentShort } from "../format.ts";
import { useText } from "../react-helpers.ts";
import type { Text } from "../react-helpers.ts";
import type { Route } from "../router.ts";
import type { Wire } from "../wire.ts";
import { RouteLink } from "./RouteLink.tsx";

// How the company's goals read on every page (founder, 2026-12-04): the
// goal as a sentence, whether the pro forma meets it, and whether a
// product or feature works for or against it.

// "EBITDA over a year at least R$ 0 by Dec 2027"; "Runway at least 18
// months, in every month".
export function goalSentence(fact: Wire<GoalFact>, t: Text["t"], language: Text["language"]): string {
  const parts: { metric: string; comparator: string; value: string } = {
    metric: t(`companyGoals.metric.${fact.metric}`),
    comparator: t(`companyGoals.comparator.${fact.comparator}`),
    value: goalValue(fact.metric, fact.value, t, language),
  };
  if (fact.byMonth === null) {
    return t("companyGoals.limit", parts);
  }
  return t("companyGoals.target", { ...parts, month: formatMonth(fact.byMonth, language) });
}

export function goalValue(metric: GoalFact["metric"], value: string, t: Text["t"], language: Text["language"]): string {
  switch (GOAL_UNITS[metric]) {
    case "brl":
      return formatMoneyCompact(value, language);
    case "rate":
      return formatPercentShort(value, language);
    case "months":
      return t("companyGoals.months", { count: formatCount(value, language, 1) });
  }
}

function readingText(metric: GoalFact["metric"], reading: Wire<MetricReading>, t: Text["t"], language: Text["language"]): string {
  const value: string = reading.value === null ? t("companyGoals.noEnd") : goalValue(metric, reading.value, t, language);
  return t("companyGoals.reading", { value: value, month: formatMonth(reading.month, language) });
}

// The month a feature's case must pay back by: "month 14, December 2027,
// when the main goal is due", or "month 36, the case's last".
export function paybackTargetText(target: Wire<PaybackTarget>, t: Text["t"], language: Text["language"]): string {
  if (target.goal === null) {
    return t("companyGoals.paybackTarget.horizon", { month: target.month });
  }
  return t("companyGoals.paybackTarget.goal", { month: target.month, byMonth: formatMonth(target.goal.byMonth, language) });
}

// Met, missed, holds, breaks: with the value the projection reaches.
export function GoalStatus(props: { goal: Wire<CompanyGoal>; check: Wire<GoalCheck> }): JSX.Element {
  const { t, language }: Text = useText();
  const good: boolean = props.check.status === "met" || props.check.status === "holds";
  const bad: boolean = props.check.status === "missed" || props.check.status === "breaks";
  let className: string = "chip goal-status";
  if (good) {
    className = "chip goal-status goal-good";
  } else if (bad) {
    className = "chip goal-status goal-bad";
  }
  return (
    <span className="goal-status-cell">
      <span className={className}>{t(`companyGoals.status.${props.check.status}`)}</span>
      {props.check.reading !== null && <span className="small muted"> {readingText(props.goal.fact.metric, props.check.reading, t, language)}</span>}
    </span>
  );
}

export function AlignmentChip(props: { alignment: Alignment }): JSX.Element {
  const { t }: Text = useText();
  return <span className={`chip goal-${props.alignment}`}>{t(`companyGoals.alignment.${props.alignment}`)}</span>;
}

// The goal's name, with "Main" on the main one.
export function GoalTitle(props: { goal: Wire<CompanyGoal> }): JSX.Element {
  const { t, language }: Text = useText();
  return (
    <span className="goal-title">
      <strong>{props.goal.title}</strong>
      {props.goal.main && <span className="chip goal-main">{t("companyGoals.main")}</span>}
      <span className="small muted goal-sentence">{goalSentence(props.goal.fact, t, language)}</span>
    </span>
  );
}

// Products and features against the goals: a row each, a column per goal.
// A feature against a goal with no review says so and links to it.
export function AlignmentTable(props: { goals: Wire<CompanyGoal[]>; rows: Wire<AlignmentRow[]>; kind: "product" | "feature"; navigate: (route: Route) => void }): JSX.Element {
  const { t }: Text = useText();
  return (
    <div className="table-scroll">
      <table className="scenarios-table goal-table">
        <thead>
          <tr>
            <th>{t(props.kind === "product" ? "companyGoals.product" : "companyGoals.feature")}</th>
            {props.goals.map(
              (goal: Wire<CompanyGoal>): JSX.Element => (
                <th key={goal.id}>{goal.title}</th>
              ),
            )}
            {props.kind === "feature" && <th>{t("companyGoals.review")}</th>}
          </tr>
        </thead>
        <tbody>
          {props.rows.map(
            (row: Wire<AlignmentRow>): JSX.Element => (
              <tr key={row.id}>
                <td>
                  {props.kind === "feature" ? (
                    <RouteLink to={{ page: "feature", featureId: row.id, step: null }} navigate={props.navigate}>
                      {row.name}
                    </RouteLink>
                  ) : (
                    row.name
                  )}
                  {row.productName !== null && <span className="small muted"> · {row.productName}</span>}
                </td>
                {row.cells.map(
                  (cell: Wire<GoalEffectCell>): JSX.Element => (
                    <td key={cell.goalId}>
                      <AlignmentChip alignment={cell.effect.alignment} />
                    </td>
                  ),
                )}
                {props.kind === "feature" && <td className="small">{reviewState(row, t)}</td>}
              </tr>
            ),
          )}
        </tbody>
      </table>
    </div>
  );
}

function reviewState(row: Wire<AlignmentRow>, t: Text["t"]): JSX.Element {
  const against: boolean = row.cells.some((cell: Wire<GoalEffectCell>): boolean => cell.effect.alignment === "against");
  if (!against) {
    return <span className="muted">{t("companyGoals.noReviewNeeded")}</span>;
  }
  if (row.needsReview) {
    return <span className="chip warn-chip">{t("companyGoals.needsReview")}</span>;
  }
  return <span>{t("companyGoals.reviewed")}</span>;
}
