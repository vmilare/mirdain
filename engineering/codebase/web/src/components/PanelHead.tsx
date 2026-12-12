import type { JSX } from "react";

export interface PanelHeadProps {
  // A short name for the part of the brief: "The goal", "The ask".
  eyebrow: string;
  // What the PM must answer, as a question (founder, 2026-11-30).
  title: string;
  // One line on how to answer it; null when there's nothing to add.
  lead: string | null;
}

// The head of every panel on the brief, so they all read the same way: a
// short name, the question the panel asks, and how to answer it.
export function PanelHead(props: PanelHeadProps): JSX.Element {
  return (
    <div className="panel-head">
      <span className="eyebrow">{props.eyebrow}</span>
      <h2>{props.title}</h2>
      {props.lead !== null && <p className="small muted">{props.lead}</p>}
    </div>
  );
}
