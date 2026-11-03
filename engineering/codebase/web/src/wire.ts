import type { Decimal } from "../../src/model/decimal.ts";

// The JSON form of a server type: the same shape, but every Decimal arrives
// as text, because decimal.js writes itself as a string (toJSON).
//
//   Wire<{ month: number; aiCost: Decimal }>  →  { month: number; aiCost: string }
//
// The web app imports the server's types with `import type`, which is erased
// when the code runs: no server code ends up in the browser. Deriving the
// wire types from them means a change on the server shows up here as a type
// error, instead of as a broken screen.
//
// How it reads, line by line:
// - a Decimal becomes a string;
// - an array becomes an array of the converted item type;
// - an object keeps its keys, each value converted the same way;
// - anything else (string, number, boolean, null) stays as it is.
export type Wire<T> = T extends Decimal
  ? string
  : T extends readonly (infer Item)[]
    ? Wire<Item>[]
    : T extends object
      ? { [Key in keyof T]: Wire<T[Key]> }
      : T;
