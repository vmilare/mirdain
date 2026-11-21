import type { IsoDate } from "./assumption.ts";
import type { Decimal } from "../model/decimal.ts";

// The company's two settings for valuing a case (PRD 05, R9; decision log
// 2026-11-20): Finance's discount rate and an EV/Sales multiple. The Head of
// Product enters them, beside the bar, with where they come from. Only ever
// added; the newest is current (core principle 2).
export interface CompanyValuation {
  // A year's rate, e.g. 0.2 for 20%.
  annualDiscountRate: Decimal;
  // e.g. 4 for 4× net revenue.
  evSalesMultiple: Decimal;
  // Where both come from, e.g. "Finance's 2027 budget memo; listed digital
  // banks' EV/Sales".
  source: string;
  setOn: IsoDate;
  setBy: string;
}
