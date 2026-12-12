import { useState } from "react";
import type { ChangeEvent, JSX } from "react";
import type { AnswerWithHistory, BriefAnswer, BriefQuestion } from "../../../src/domain/brief.ts";
import { saveBriefAnswer } from "../api.ts";
import { formatDate } from "../format.ts";
import { useCanEdit, useText } from "../react-helpers.ts";
import type { State, Text } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";
import { describeError } from "./form-helpers.tsx";

// One answer of a brief (PRD 03, R3, R6), with its history. Used by the
// core questions (BriefScreen.tsx) and the change's description
// (BriefFiles.tsx).

export interface AnswerFieldProps {
  featureId: string;
  question: BriefQuestion;
  answer: Wire<AnswerWithHistory>;
  onSaved: () => void;
}

// One answer: a text box that saves on its own when the PM leaves it (the
// "blur" event: focus moves to anything else, a click on the journey
// included), who wrote the current text and when, and the earlier versions.
// Saving only when the text changed keeps the history free of copies
// (decision log, 2026-11-20: a Save button was easy to miss, and switching
// steps lost the text).
export function AnswerField(props: AnswerFieldProps): JSX.Element {
  const { t, language }: Text = useText();
  const saved: string = props.answer.current?.text ?? "";
  const [text, setText]: State<string> = useState<string>(saved);
  const [error, setError]: State<string> = useState<string>("");
  const [saving, setSaving]: State<boolean> = useState<boolean>(false);
  const current: Wire<BriefAnswer> | null = props.answer.current;
  const canEdit: boolean = useCanEdit();
  const fieldId: string = `brief-${props.question}`;

  async function saveIfChanged(): Promise<void> {
    if (!canEdit || text.trim() === saved) {
      return;
    }
    setSaving(true);
    try {
      await saveBriefAnswer(props.featureId, props.question, text);
      setError("");
      props.onSaved();
    } catch (caught: unknown) {
      setError(describeError(caught));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="answer">
      <label className="field" htmlFor={fieldId}>
        <span>{t(`brief.q.${props.question}`)}</span>
      </label>
      <textarea
        id={fieldId}
        rows={2}
        value={text}
        readOnly={!canEdit}
        placeholder={t(`brief.hint.${props.question}`)}
        onChange={(event: ChangeEvent<HTMLTextAreaElement>): void => setText(event.target.value)}
        onBlur={(): void => void saveIfChanged()}
      />
      <div className="answer-foot">
        <span className="small muted">
          {current === null ? t("brief.unanswered") : t("brief.answeredBy", { name: current.changedBy, date: formatDate(current.changedOn, language) })}
        </span>
        {saving && <span className="small muted">{t("brief.saving")}</span>}
      </div>
      {error !== "" && <p className="error small">{error}</p>}
      <AnswerHistory history={props.answer.history} />
    </div>
  );
}

interface AnswerHistoryProps {
  history: Wire<BriefAnswer>[];
}

// R6: earlier versions, newest first. <details> is the browser's own
// open-and-close box: <summary> is the line you click, the rest shows when
// it's open. No state, no JavaScript, and keyboards and screen readers
// already know how to use it.
function AnswerHistory(props: AnswerHistoryProps): JSX.Element | null {
  const { t, language }: Text = useText();
  if (props.history.length === 0) {
    return null;
  }
  // slice() copies first: reverse() would otherwise flip the props' own array.
  const newestFirst: Wire<BriefAnswer>[] = props.history.slice().reverse();
  return (
    <details className="history small">
      <summary>{t("brief.history", { count: props.history.length })}</summary>
      <ol className="list-plain">
        {newestFirst.map(
          (answer: Wire<BriefAnswer>, index: number): JSX.Element => (
            <li key={index}>
              <span className="muted">{t("brief.answeredBy", { name: answer.changedBy, date: formatDate(answer.changedOn, language) })}: </span>
              {answer.text === "" ? <em className="muted">{t("brief.cleared")}</em> : answer.text}
            </li>
          ),
        )}
      </ol>
    </details>
  );
}
