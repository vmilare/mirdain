import { useRef, useState } from "react";
import type { ChangeEvent, JSX, RefObject } from "react";
import type { Attachment, AttachmentKind } from "../../../src/domain/attachment.ts";
import type { AnswerWithHistory } from "../../../src/domain/brief.ts";
import type { User } from "../../../src/domain/portfolio.ts";
import type { EvidenceProposal, Suggestion } from "../../../src/domain/suggestion.ts";
import type { MoveDirection } from "../../../src/service/attachment-service.ts";
import {
  acceptSuggestion,
  attachmentFileUrl,
  fetchAttachments,
  fetchSuggestions,
  hideAttachment,
  moveAttachment,
  rejectSuggestion,
  retitleAttachment,
  uploadAttachment,
} from "../api.ts";
import { useCanEdit, useLoader, useText } from "../react-helpers.ts";
import type { Loaded, State, Text } from "../react-helpers.ts";
import type { Wire } from "../wire.ts";
import { describeError } from "./form-helpers.tsx";
import { AnswerField } from "./AnswerField.tsx";
import { PanelHead } from "./PanelHead.tsx";

// The brief's optional parts (PRD 03, R4, R5): the change, as screens in
// order or a description, and research files with the findings the analyst
// proposes from them. Skipping both is fine: the analyst assumes, and says
// so.

function visibleOfKind(attachments: Wire<Attachment>[], kind: AttachmentKind): Wire<Attachment>[] {
  return attachments.filter((item: Wire<Attachment>): boolean => item.kind === kind && item.hiddenOn === null);
}

// ---- The change ----

export interface ChangeSectionProps {
  featureId: string;
  // The brief's refresh counter: any change anywhere reloads every section,
  // so a screen attached from "what's still missing" shows here too.
  round: number;
  onChanged: () => void;
  description: Wire<AnswerWithHistory>;
  onDescriptionSaved: () => void;
}

export function ChangeSection(props: ChangeSectionProps): JSX.Element {
  const { t }: Text = useText();
  const loaded: Loaded<Wire<Attachment[]>> = useLoader(
    (): Promise<Wire<Attachment[]>> => fetchAttachments(props.featureId),
    `screens:${props.featureId}:${props.round}`,
  );
  const screens: Wire<Attachment>[] = visibleOfKind(loaded.data ?? [], "screen");
  const described: boolean = (props.description.current?.text ?? "") !== "";

  return (
    <section className="panel stack-tight">
      <PanelHead eyebrow={t("brief.panel.change.eyebrow")} title={t("brief.panel.change.title")} lead={t("brief.panel.change.lead")} />
      {loaded.error !== null && <p className="error">{t("app.error", { message: loaded.error })}</p>}
      {screens.length === 0 && !described && <p className="muted small">{t("brief.notProvided")}</p>}
      <ol className="screens">
        {screens.map(
          (screen: Wire<Attachment>, index: number): JSX.Element => (
            <ScreenItem key={screen.id} screen={screen} number={index + 1} last={index === screens.length - 1} onChanged={props.onChanged} />
          ),
        )}
      </ol>
      <FileUploader featureId={props.featureId} kind="screen" label={t("brief.change.addScreen")} onUploaded={props.onChanged} />
      <AnswerField featureId={props.featureId} question="change" answer={props.description} onSaved={props.onDescriptionSaved} />
    </section>
  );
}

interface ScreenItemProps {
  screen: Wire<Attachment>;
  number: number;
  last: boolean;
  onChanged: () => void;
}

function ScreenItem(props: ScreenItemProps): JSX.Element {
  const { t }: Text = useText();
  const canEdit: boolean = useCanEdit();
  const [error, setError]: State<string> = useState<string>("");

  async function act(work: () => Promise<unknown>): Promise<void> {
    try {
      await work();
      setError("");
      props.onChanged();
    } catch (caught: unknown) {
      setError(describeError(caught));
    }
  }

  function move(direction: MoveDirection): void {
    void act((): Promise<unknown> => moveAttachment(props.screen.id, direction));
  }

  return (
    <li className="screen card">
      <a href={attachmentFileUrl(props.screen.id)} target="_blank" rel="noreferrer">
        <img src={attachmentFileUrl(props.screen.id)} alt={props.screen.title || props.screen.fileName} />
      </a>
      <div className="stack-tight grow">
        <p className="eyebrow">{t("brief.change.screen", { n: props.number })}</p>
        <TitleField attachment={props.screen} label={t("brief.change.caption")} onSaved={props.onChanged} />
        <div className="actions" hidden={!canEdit}>
          <button type="button" disabled={props.number === 1} onClick={(): void => move("up")}>
            {t("brief.change.up")}
          </button>
          <button type="button" disabled={props.last} onClick={(): void => move("down")}>
            {t("brief.change.down")}
          </button>
          <button className="ghost" type="button" onClick={(): void => void act((): Promise<unknown> => hideAttachment(props.screen.id))}>
            {t("brief.remove")}
          </button>
        </div>
        {error !== "" && <p className="error small">{error}</p>}
      </div>
    </li>
  );
}

// ---- Research ----

export interface ResearchSectionProps {
  featureId: string;
  round: number;
  onChanged: () => void;
  initiativeId: string;
  user: Wire<User>;
}

export function ResearchSection(props: ResearchSectionProps): JSX.Element {
  const { t }: Text = useText();
  const loaded: Loaded<Wire<Attachment[]>> = useLoader(
    (): Promise<Wire<Attachment[]>> => fetchAttachments(props.featureId),
    `research:${props.featureId}:${props.round}`,
  );
  const files: Wire<Attachment>[] = visibleOfKind(loaded.data ?? [], "research");

  return (
    <section className="panel stack-tight">
      <PanelHead eyebrow={t("brief.panel.research.eyebrow")} title={t("brief.panel.research.title")} lead={t("brief.panel.research.lead")} />
      {loaded.error !== null && <p className="error">{t("app.error", { message: loaded.error })}</p>}
      {files.length === 0 && <p className="muted small">{t("brief.notProvided")}</p>}
      <ul className="list-plain stack-tight">
        {files.map(
          (file: Wire<Attachment>): JSX.Element => (
            <ResearchItem key={file.id} file={file} onChanged={props.onChanged} />
          ),
        )}
      </ul>
      <FileUploader featureId={props.featureId} kind="research" label={t("brief.research.addFile")} onUploaded={props.onChanged} />
      <p className="small muted">{t("brief.research.accepted")}</p>
      <Findings initiativeId={props.initiativeId} user={props.user} />
    </section>
  );
}

interface ResearchItemProps {
  file: Wire<Attachment>;
  onChanged: () => void;
}

function ResearchItem(props: ResearchItemProps): JSX.Element {
  const { t }: Text = useText();
  const canEdit: boolean = useCanEdit();
  const [error, setError]: State<string> = useState<string>("");

  async function hide(): Promise<void> {
    try {
      await hideAttachment(props.file.id);
      props.onChanged();
    } catch (caught: unknown) {
      setError(describeError(caught));
    }
  }

  return (
    <li className="card stack-tight">
      <TitleField attachment={props.file} label={t("brief.research.fileTitle")} onSaved={props.onChanged} />
      <p className="small">
        <a href={attachmentFileUrl(props.file.id)} target="_blank" rel="noreferrer">
          {props.file.fileName}
        </a>{" "}
        <button className="ghost" type="button" hidden={!canEdit} onClick={(): void => void hide()}>
          {t("brief.remove")}
        </button>
      </p>
      {error !== "" && <p className="error small">{error}</p>}
    </li>
  );
}

interface FindingsProps {
  initiativeId: string;
  user: Wire<User>;
}

// R5: what the analyst found in the files, waiting for the PM. Adopting one
// makes it evidence owned by the signed-in user (core principle 3).
function Findings(props: FindingsProps): JSX.Element {
  const { t }: Text = useText();
  const pending: Loaded<Wire<Suggestion[]>> = useLoader(
    (): Promise<Wire<Suggestion[]>> => fetchSuggestions(props.initiativeId, "pending"),
    `findings:${props.initiativeId}`,
  );
  const findings: Wire<Suggestion>[] = (pending.data ?? []).filter(
    (suggestion: Wire<Suggestion>): boolean => suggestion.payload.kind === "evidence",
  );

  return (
    <div className="stack-tight">
      <h3>{t("brief.research.findings")}</h3>
      {findings.length === 0 && <p className="small muted">{t("brief.research.noFindings")}</p>}
      {findings.map(
        (finding: Wire<Suggestion>): JSX.Element => (
          <FindingCard key={finding.id} finding={finding} user={props.user} onDecided={pending.reload} />
        ),
      )}
    </div>
  );
}

interface FindingCardProps {
  finding: Wire<Suggestion>;
  user: Wire<User>;
  onDecided: () => void;
}

function FindingCard(props: FindingCardProps): JSX.Element | null {
  const { t }: Text = useText();
  const canEdit: boolean = useCanEdit();
  const [error, setError]: State<string> = useState<string>("");
  const payload: Wire<Suggestion>["payload"] = props.finding.payload;
  if (payload.kind !== "evidence") {
    return null;
  }
  const evidence: Wire<EvidenceProposal> = payload;

  async function decide(adopt: boolean): Promise<void> {
    try {
      if (adopt) {
        await acceptSuggestion(props.finding.id, props.user.name);
      } else {
        await rejectSuggestion(props.finding.id);
      }
      props.onDecided();
    } catch (caught: unknown) {
      setError(describeError(caught));
    }
  }

  return (
    <article className="card suggestion stack-tight">
      <p>{evidence.description}</p>
      <p className="small muted">
        {evidence.reference} · {t(`evidenceType.${evidence.type}`)} · {t(`assumption.label.${evidence.key}`)}
      </p>
      <div className="actions" hidden={!canEdit}>
        <button className="primary" type="button" onClick={(): void => void decide(true)}>
          {t("brief.research.adopt")}
        </button>
        <button type="button" onClick={(): void => void decide(false)}>
          {t("brief.research.dismiss")}
        </button>
      </div>
      {error !== "" && <p className="error small">{error}</p>}
    </article>
  );
}

// ---- Shared ----

interface TitleFieldProps {
  attachment: Wire<Attachment>;
  label: string;
  onSaved: () => void;
}

// A screen's caption or a file's title, saved when the PM leaves the field
// and it changed (like the brief's answers, AnswerField.tsx).
function TitleField(props: TitleFieldProps): JSX.Element {
  const [title, setTitle]: State<string> = useState<string>(props.attachment.title);
  const [error, setError]: State<string> = useState<string>("");
  const canEdit: boolean = useCanEdit();

  async function saveIfChanged(): Promise<void> {
    if (!canEdit || title.trim() === props.attachment.title) {
      return;
    }
    try {
      await retitleAttachment(props.attachment.id, title);
      setError("");
      props.onSaved();
    } catch (caught: unknown) {
      setError(describeError(caught));
    }
  }

  return (
    <div className="form-row-inline">
      <label className="field grow">
        <span>{props.label}</span>
        <input
          value={title}
          readOnly={!canEdit}
          onChange={(event: ChangeEvent<HTMLInputElement>): void => setTitle(event.target.value)}
          onBlur={(): void => void saveIfChanged()}
        />
      </label>
      {error !== "" && <p className="error small">{error}</p>}
    </div>
  );
}

// What the file picker offers (the server checks the bytes anyway). Text
// files have no reliable type in every browser, so they go by extension.
const SCREEN_ACCEPT: string = "image/png,image/jpeg";
const RESEARCH_ACCEPT: string = "image/png,image/jpeg,application/pdf,.md,.markdown,.txt,.csv";

interface FileUploaderProps {
  featureId: string;
  kind: AttachmentKind;
  label: string;
  onUploaded: () => void;
}

// A button that opens the browser's file picker, then uploads the file.
//
// The <input type="file"> is hidden, because its look can't be styled. A
// ref is how React lets our code reach the real element on the page:
// useRef gives a box whose `.current` React fills with the <input> once it
// exists, so the button's click can call the input's own click().
export function FileUploader(props: FileUploaderProps): JSX.Element | null {
  const { t }: Text = useText();
  const canEdit: boolean = useCanEdit();
  const input: RefObject<HTMLInputElement | null> = useRef<HTMLInputElement>(null);
  const [busy, setBusy]: State<boolean> = useState<boolean>(false);
  const [error, setError]: State<string> = useState<string>("");
  const accept: string = props.kind === "screen" ? SCREEN_ACCEPT : RESEARCH_ACCEPT;

  async function upload(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file: File | undefined = event.target.files?.[0];
    // Clear it, so picking the same file again still fires a change.
    event.target.value = "";
    if (file === undefined) {
      return;
    }
    setBusy(true);
    try {
      await uploadAttachment(props.featureId, props.kind, file, "");
      setError("");
      props.onUploaded();
    } catch (caught: unknown) {
      setError(describeError(caught));
    } finally {
      setBusy(false);
    }
  }

  if (!canEdit) {
    return null;
  }
  return (
    <div>
      <input ref={input} type="file" accept={accept} hidden onChange={(event: ChangeEvent<HTMLInputElement>): void => void upload(event)} />
      <button type="button" disabled={busy} onClick={(): void => input.current?.click()}>
        {busy ? t("brief.uploading") : props.label}
      </button>
      {error !== "" && <p className="error small">{error}</p>}
    </div>
  );
}
