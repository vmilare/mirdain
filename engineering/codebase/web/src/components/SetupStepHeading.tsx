import type { JSX } from "react";

// Each Company setup step's heading: its number, its name, and where it
// stands.
export function StepHeading(props: { number: number; title: string; sub: string; state: string; done: boolean }): JSX.Element {
  return (
    <div className="setup-step-head">
      <span className="setup-step-number">{props.number}</span>
      <div>
        <h2>{props.title}</h2>
        <p className="small muted">{props.sub}</p>
      </div>
      <span className={props.done ? "chip setup-done" : "chip setup-todo"}>{props.state}</span>
    </div>
  );
}
