import type { ProductLine } from "../model/company/statements.ts";
import type { IsoDate } from "./assumption.ts";

// A product's own P&L lines (founder, 2026-12-04). Every product has the
// five standard lines (gross revenue, taxes on revenue, cost to serve,
// acquisition, fixed costs). The product team can propose more, such as
// "Interchange revenue" or "Credit losses"; Finance accepts or declines,
// since the lines are the company's chart of accounts. Each line has one
// of the five as its type: the type decides which subtotal it feeds and
// how the pro forma projects it.

export type PnlLineStatus = "proposed" | "accepted" | "declined";

export interface PnlLine {
  // The line's id as text: statement rows carry it (StatementRow.lineId).
  id: string;
  productId: string;
  name: string;
  category: ProductLine;
  // Why the product team needs it.
  reason: string;
  proposedOn: IsoDate;
  proposedBy: string;
  status: PnlLineStatus;
  decidedOn: IsoDate | null;
  decidedBy: string | null;
  // Finance's note when it declines.
  note: string | null;
}

export interface LineProposal {
  name: string;
  category: ProductLine;
  reason: string;
}
