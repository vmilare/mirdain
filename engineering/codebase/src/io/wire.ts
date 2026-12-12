import type { Decimal } from "../model/decimal.ts";

// The JSON form of a type: the same shape, but every Decimal is text,
// because decimal.js writes itself as a string (toJSON). The browser
// receives the server's answers in this form; a frozen pitch is stored in
// it (PRD 06, R8).
export type Wire<T> = T extends Decimal
  ? string
  : T extends readonly (infer Item)[]
    ? Wire<Item>[]
    : T extends object
      ? { [Key in keyof T]: Wire<T[Key]> }
      : T;
