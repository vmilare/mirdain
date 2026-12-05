import { useEffect, useState } from "react";
import type { ChangeEvent, JSX } from "react";
import { APP_NAME } from "../../../src/config/app.ts";
import type { AnalystRun } from "../../../src/agent/analyst-runner.ts";
import type { CompanyGoal } from "../../../src/domain/company-goals.ts";
import type { User } from "../../../src/domain/portfolio.ts";
import { decideCompanyGoal, fetchCompanyGoals, translateCompanyGoals, writeCompanyGoals } from "../api.ts";
import type { CompanyGoalsResponse, GoalDecisionName } from "../api.ts";
import { formatDate } from "../format.ts";
import { messageOf, useText } from "../react-helpers.ts";
import type { State, Text } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";
import { GoalTitle, goalSentence } from "./goal-views.tsx";
import { StepHeading } from "./SetupStepHeading.tsx";

// Company setup, step 5: the company's goals (founder, 2026-12-04). The
// Head of Product writes in plain words what the company intends for the
// next few years; the analyst (the user's own Claude, started by the app)
// translates it into at most three goals the model can check; Finance
// accepts each one and becomes its owner, picks the main one, and retires
// them. Company projections then checks them on the pro forma. The main
// goal's month is also when every feature's case must pay back
// (payback-target-service.ts).

type Goals = Wire<CompanyGoalsResponse>;

const POLL_MS: number = 3000;

export function CompanyGoalsStep(props: { number: number; user: Wire<User> }): JSX.Element {
  const { t }: Text = useText();
  const [goals, setGoals]: State<Goals | null> = useState<Goals | null>(null);
  const [error, setError]: State<string> = useState<string>("");
  const running: boolean = goals?.analyst.runs.some((run: Wire<AnalystRun>): boolean => run.status === "running") === true;

  function load(): void {
    fetchCompanyGoals([])
      .then((latest: Goals): void => setGoals(latest))
      .catch((caught: unknown): void => setError(messageOf(caught)));
  }

  useEffect((): void => {
    load();
  }, []);

  // The analyst proposes from outside this page: while it runs, look for
  // its proposals every few seconds.
  useEffect((): (() => void) => {
    if (!running) {
      return (): void => {};
    }
    const timer: number = window.setInterval(load, POLL_MS);
    return (): void => window.clearInterval(timer);
  }, [running]);

  function act(work: Promise<Goals>): void {
    setError("");
    work.then((latest: Goals): void => setGoals(latest)).catch((caught: unknown): void => setError(messageOf(caught)));
  }

  if (goals === null) {
    return <section className="panel">{error === "" ? <p className="muted">{t("app.loading")}</p> : <p className="error">{error}</p>}</section>;
  }
  const inForce: Wire<CompanyGoal>[] = goals.setup.goals.filter((goal: Wire<CompanyGoal>): boolean => goal.state === "accepted");
  const proposed: Wire<CompanyGoal>[] = goals.setup.goals.filter((goal: Wire<CompanyGoal>): boolean => goal.state === "proposed");
  const isFinance: boolean = props.user.role === "finance";

  return (
    <section className="panel stack-tight">
      <StepHeading
        number={props.number}
        title={t("setup.goals.title")}
        sub={t("setup.goals.sub", { max: goals.setup.max })}
        state={inForce.length > 0 ? t("setup.goals.inForce", { count: inForce.length, max: goals.setup.max }) : t("setup.state.toDo")}
        done={inForce.length > 0}
      />
      <StatementPanel goals={goals} user={props.user} onSave={(text: string): void => act(writeCompanyGoals(text))} />
      <AnalystStatus goals={goals} running={running} canAsk={props.user.role !== "pm"} onAsk={(): void => act(translateCompanyGoals())} />
      {proposed.length > 0 && (
        <div className="stack-tight">
          <h3>{t("setup.goals.proposed")}</h3>
          {!isFinance && <p className="small muted">{t("setup.goals.financeDecides")}</p>}
          <ul className="list-plain stack-tight">
            {proposed.map(
              (goal: Wire<CompanyGoal>): JSX.Element => (
                <ProposedGoal key={goal.id} goal={goal} canDecide={isFinance} full={inForce.length >= goals.setup.max} onDecide={(decision: GoalDecisionName): void => act(decideCompanyGoal(goal.id, decision))} />
              ),
            )}
          </ul>
        </div>
      )}
      <div className="stack-tight">
        <h3>{t("setup.goals.inForceTitle", { count: inForce.length, max: goals.setup.max })}</h3>
        {inForce.length === 0 ? (
          <p className="small muted">{t("setup.goals.noneInForce")}</p>
        ) : (
          <ul className="list-plain stack-tight">
            {inForce.map(
              (goal: Wire<CompanyGoal>): JSX.Element => (
                <GoalInForce key={goal.id} goal={goal} canDecide={isFinance} onDecide={(decision: GoalDecisionName): void => act(decideCompanyGoal(goal.id, decision))} />
              ),
            )}
          </ul>
        )}
      </div>
      {error !== "" && <p className="error small">{error}</p>}
    </section>
  );
}

// What the Head of Product wrote, and the box to write it.
function StatementPanel(props: { goals: Goals; user: Wire<User>; onSave: (text: string) => void }): JSX.Element {
  const { t, language }: Text = useText();
  const statement: Goals["setup"]["statement"] = props.goals.setup.statement;
  const [text, setText]: State<string> = useState<string>(statement?.text ?? "");
  const canWrite: boolean = props.user.role === "head-of-product";
  return (
    <div className="stack-tight">
      {statement !== null && (
        <>
          <blockquote className="decision-quote">{statement.text}</blockquote>
          <p className="small muted">{t("setup.goals.writtenBy", { name: statement.writtenBy, date: formatDate(statement.writtenOn, language) })}</p>
        </>
      )}
      {canWrite ? (
        <div className="stack-tight">
          <label className="field">
            <span>{t("setup.goals.textLabel")}</span>
            <textarea rows={4} value={text} placeholder={t("setup.goals.placeholder")} onChange={(event: ChangeEvent<HTMLTextAreaElement>): void => setText(event.target.value)} />
          </label>
          <div className="actions">
            <button type="button" className="primary" disabled={text.trim() === "" || text.trim() === statement?.text} onClick={(): void => props.onSave(text)}>
              {t("setup.goals.save", { app: APP_NAME })}
            </button>
          </div>
        </div>
      ) : (
        statement === null && <p className="small muted">{t("setup.goals.headWrites")}</p>
      )}
    </div>
  );
}

// Where the analyst's translation stands.
function AnalystStatus(props: { goals: Goals; running: boolean; canAsk: boolean; onAsk: () => void }): JSX.Element | null {
  const { t }: Text = useText();
  if (props.goals.setup.statement === null) {
    return null;
  }
  if (!props.goals.analyst.available) {
    return <p className="small muted">{t("setup.goals.noAnalyst", { app: APP_NAME })}</p>;
  }
  const runs: Wire<AnalystRun[]> = props.goals.analyst.runs;
  const latest: Wire<AnalystRun> | undefined = runs[runs.length - 1];
  if (props.running) {
    return <p className="notice small">{t("setup.goals.translating", { app: APP_NAME })}</p>;
  }
  return (
    <div className="stack-tight">
      {latest?.status === "done" && latest.answer !== null && <p className="small analyst-answer">{latest.answer}</p>}
      {latest?.status === "failed" && <p className="error small">{t("setup.goals.failed", { error: latest.error ?? "" })}</p>}
      {props.canAsk && (
        <div className="actions">
          <button type="button" onClick={props.onAsk}>
            {t("setup.goals.translateAgain", { app: APP_NAME })}
          </button>
        </div>
      )}
    </div>
  );
}

function ProposedGoal(props: { goal: Wire<CompanyGoal>; canDecide: boolean; full: boolean; onDecide: (decision: GoalDecisionName) => void }): JSX.Element {
  const { t, language }: Text = useText();
  return (
    <li className="goal-card stack-tight">
      <div className="goal-title">
        <strong>{props.goal.title}</strong>
        <span className="chip suggested-chip">{t("setup.goals.fromAnalyst", { app: APP_NAME })}</span>
      </div>
      <p>{goalSentence(props.goal.fact, t, language)}</p>
      <p className="small muted">
        “{props.goal.quote}” · {props.goal.why}
      </p>
      {props.canDecide && (
        <div className="actions">
          <button type="button" className="primary" disabled={props.full} onClick={(): void => props.onDecide("accept")}>
            {t("setup.goals.accept")}
          </button>
          <button type="button" onClick={(): void => props.onDecide("dismiss")}>
            {t("setup.goals.dismiss")}
          </button>
          {props.full && <span className="small muted">{t("setup.goals.full")}</span>}
        </div>
      )}
    </li>
  );
}

function GoalInForce(props: { goal: Wire<CompanyGoal>; canDecide: boolean; onDecide: (decision: GoalDecisionName) => void }): JSX.Element {
  const { t, language }: Text = useText();
  return (
    <li className="goal-card stack-tight">
      <GoalTitle goal={props.goal} />
      <p className="small muted">{t("setup.goals.acceptedBy", { name: props.goal.decidedBy ?? "", date: formatDate(props.goal.decidedOn ?? "", language) })}</p>
      {props.canDecide && (
        <div className="actions">
          {!props.goal.main && (
            <button type="button" onClick={(): void => props.onDecide("main")}>
              {t("setup.goals.makeMain")}
            </button>
          )}
          <button type="button" onClick={(): void => props.onDecide("retire")}>
            {t("setup.goals.retire")}
          </button>
        </div>
      )}
    </li>
  );
}
