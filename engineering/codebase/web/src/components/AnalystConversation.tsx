import { useEffect, useState } from "react";
import type { ChangeEvent, JSX } from "react";
import type { AnalystRun } from "../../../src/agent/analyst-runner.ts";
import { askAnalyst, fetchAnalyst } from "../api.ts";
import type { AnalystRuns } from "../api.ts";
import { localeFor } from "../format.ts";
import { useCanEdit, useText } from "../react-helpers.ts";
import type { State, Text } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";
import { describeError } from "./form-helpers.tsx";

// The analyst at work (founder, 2026-12-02): the first pass the app starts
// when the feature enters value sizing, what the analyst said, and asking
// it for more (step 5 of the founder's flow). The analyst is the PM's own
// Claude, run on this computer; what it finds arrives as cards and drafts.

export interface AnalystConversationProps {
  featureId: string;
  // A run finished: the cards and the sizing reload.
  onFinished: () => void;
}

const POLL_MS: number = 3000;

export function AnalystConversation(props: AnalystConversationProps): JSX.Element | null {
  const { t, language }: Text = useText();
  const canEdit: boolean = useCanEdit();
  const [state, setState]: State<Wire<AnalystRuns> | null> = useState<Wire<AnalystRuns> | null>(null);
  const [question, setQuestion]: State<string> = useState<string>("");
  const [error, setError]: State<string> = useState<string>("");
  const running: boolean = state?.runs.some((run: Wire<AnalystRun>): boolean => run.status === "running") === true;

  // Checks on the analyst: often while it works, so the PM sees it finish.
  useEffect((): (() => void) => {
    let stale: boolean = false;
    function check(): void {
      fetchAnalyst(props.featureId)
        .then((latest: Wire<AnalystRuns>): void => {
          if (stale) {
            return;
          }
          const wasRunning: boolean = state?.runs.some((run: Wire<AnalystRun>): boolean => run.status === "running") === true;
          const nowRunning: boolean = latest.runs.some((run: Wire<AnalystRun>): boolean => run.status === "running");
          setState(latest);
          if (wasRunning && !nowRunning) {
            props.onFinished();
          }
        })
        .catch((): void => {
          // The next check tries again.
        });
    }
    check();
    const timer: number = window.setInterval(check, POLL_MS);
    return (): void => {
      stale = true;
      window.clearInterval(timer);
    };
  }, [props.featureId, running]);

  async function ask(text: string | null): Promise<void> {
    try {
      setState(await askAnalyst(props.featureId, text));
      setQuestion("");
      setError("");
    } catch (caught: unknown) {
      setError(describeError(caught));
    }
  }

  if (state === null) {
    return null;
  }
  if (!state.available) {
    return (
      <section className="panel stack-tight analyst-conversation">
        <h2>{t("sizing.analyst.title")}</h2>
        <p className="small muted">{t("sizing.analyst.unavailable")}</p>
      </section>
    );
  }
  return (
    <section className="panel stack-tight analyst-conversation" aria-live="polite">
      <div>
        <h2>
          <span className="ai-mark" aria-hidden="true">
            ✦
          </span>{" "}
          {t("sizing.analyst.title")}
        </h2>
        <p className="small muted">{t("sizing.analyst.lead")}</p>
      </div>
      {state.runs.length === 0 && <p className="small muted">{t("sizing.analyst.notYet")}</p>}
      {state.runs.map(
        (run: Wire<AnalystRun>): JSX.Element => (
          <div key={run.id} className="analyst-turn stack-tight">
            <p className="small">
              <strong>{run.question === null ? t("sizing.analyst.firstPass") : run.question}</strong>
              <span className="muted"> · {timeOf(run.startedAt, language)}</span>
            </p>
            {run.status === "running" && <p className="small analyst-working">{t(run.question === null ? "sizing.analyst.workingFirst" : "sizing.analyst.working")}</p>}
            {run.status === "done" && run.answer !== null && <p className="small analyst-answer">{richText(run.answer)}</p>}
            {run.status === "failed" && <p className="small error">{t("sizing.analyst.failed", { error: run.error ?? "" })}</p>}
          </div>
        ),
      )}
      {canEdit && (
        <>
          {!running && (state.runs.length === 0 || state.runs.every((run: Wire<AnalystRun>): boolean => run.status === "failed")) && (
            <button type="button" className="primary" onClick={(): void => void ask(null)}>
              {t("sizing.analyst.runFirst")}
            </button>
          )}
          <label className="small analyst-ask">
            <span>{t("sizing.analyst.ask")}</span>
            <textarea rows={2} value={question} disabled={running} placeholder={t("sizing.analyst.askPlaceholder")} onChange={(event: ChangeEvent<HTMLTextAreaElement>): void => setQuestion(event.target.value)} />
          </label>
          <div className="row">
            <button type="button" disabled={running || question.trim() === ""} onClick={(): void => void ask(question)}>
              {t("sizing.analyst.send")}
            </button>
          </div>
        </>
      )}
      {error !== "" && <p className="error small">{error}</p>}
    </section>
  );
}

function timeOf(iso: string, language: Text["language"]): string {
  const date: Date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleTimeString(localeFor(language), { hour: "2-digit", minute: "2-digit" });
}

// The analyst writes a little Markdown: **bold** and [text](link). It's
// shown as text, with those two turned into a bold run and a link, built as
// React elements (never as HTML, so nothing it writes can run in the page).
function richText(text: string): JSX.Element[] {
  const parts: JSX.Element[] = [];
  const pattern: RegExp = /\*\*([^*]+)\*\*|\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g;
  let last: number = 0;
  let match: RegExpExecArray | null = pattern.exec(text);
  while (match !== null) {
    if (match.index > last) {
      parts.push(<span key={`t${last}`}>{text.slice(last, match.index)}</span>);
    }
    if (match[1] !== undefined) {
      parts.push(<strong key={`b${match.index}`}>{match[1]}</strong>);
    } else {
      parts.push(
        <a key={`a${match.index}`} href={match[3]} target="_blank" rel="noreferrer">
          {match[2]}
        </a>,
      );
    }
    last = match.index + match[0].length;
    match = pattern.exec(text);
  }
  if (last < text.length) {
    parts.push(<span key={`t${last}`}>{text.slice(last)}</span>);
  }
  return parts;
}

