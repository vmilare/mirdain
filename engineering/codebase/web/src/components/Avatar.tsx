import type { JSX } from "react";

export interface AvatarProps {
  name: string;
}

// A person's initials in a circle. aria-hidden: the name is always written
// beside it, so a screen reader doesn't need to read "AS" too.
export function Avatar(props: AvatarProps): JSX.Element {
  return (
    <span className="avatar" aria-hidden="true">
      {initialsOf(props.name)}
    </span>
  );
}

// "Ana Souza" → "AS"; "ana" → "A"; "" → "?".
export function initialsOf(name: string): string {
  const words: string[] = name.trim().split(/\s+/);
  let initials: string = "";
  for (const word of words.slice(0, 2)) {
    initials += word.charAt(0).toUpperCase();
  }
  return initials === "" ? "?" : initials;
}
