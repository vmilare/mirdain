import type { IsoDate } from "../domain/assumption.ts";

// Today's date on the PM's machine, as "YYYY-MM-DD". Only the outer layers
// (API, MCP server, demo loader) call this and pass the result down; the model
// never reads the date (core principle 1).
//
// Local date on purpose: toISOString() is in UTC, so in São Paulo (UTC−3)
// it would already say "tomorrow" after 21:00.
export function todayOnThisMachine(): IsoDate {
  const now: Date = new Date();
  const year: string = String(now.getFullYear());
  // getMonth() counts from 0 (January is 0), a classic JavaScript trap.
  const month: string = String(now.getMonth() + 1).padStart(2, "0");
  const day: string = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
