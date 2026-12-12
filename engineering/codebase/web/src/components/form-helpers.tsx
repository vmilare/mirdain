import type { ChangeEvent, JSX } from "react";
import { ApiError } from "../api.ts";
import { messageOf } from "../react-helpers.ts";

// Small pieces every form uses.

export interface TextFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
}

// A labelled text input whose value lives in the parent's state
// (a "controlled" input).
export function TextField(props: TextFieldProps): JSX.Element {
  return (
    <label>
      {props.label}
      <input
        value={props.value}
        onChange={(event: ChangeEvent<HTMLInputElement>): void => props.onChange(event.target.value)}
      />
    </label>
  );
}

// The server's message, plus which fields it refused.
export function describeError(caught: unknown): string {
  if (caught instanceof ApiError && caught.issues.length > 0) {
    const fields: string[] = [];
    for (const issue of caught.issues) {
      fields.push(`${issue.path}: ${issue.message}`);
    }
    return `${caught.message} (${fields.join("; ")})`;
  }
  return messageOf(caught);
}
