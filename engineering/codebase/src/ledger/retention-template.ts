import type { AssumptionKey, Unit } from "../domain/assumption.ts";

// The assumptions the retention template (F19) needs, with their unit and
// whether they claim an effect of the initiative. The template is fixed code,
// not AI output: AI may propose *which* template fits, never its shape.

export interface TemplateAssumption {
  unit: Unit;
  measuresEffect: boolean;
}

// A Record over every AssumptionKey: if the model gains an input, this
// stops compiling until the template says what that input is.
export const RETENTION_TEMPLATE: Record<AssumptionKey, TemplateAssumption> = {
  activeCustomersAtStart: { unit: "count", measuresEffect: false },
  baselineMonthlyRetention: { unit: "fraction", measuresEffect: false },
  baselineRetentionTrendPerMonth: { unit: "fraction", measuresEffect: false },
  chatbotUserShare: { unit: "fraction", measuresEffect: false },
  // Adoption is a behavior a pilot counts directly; it doesn't need a
  // control group. The retention gain is a *caused* difference and does.
  chatbotPixAdoption: { unit: "fraction", measuresEffect: false },
  retentionGainAmongFeatureUsers: { unit: "fraction", measuresEffect: true },
  averageBalancePerCustomer: { unit: "brl", measuresEffect: false },
  monthlyYieldKeptOnBalances: { unit: "fraction", measuresEffect: false },
  monthlyCardSpendPerCustomer: { unit: "brl", measuresEffect: false },
  interchangeRate: { unit: "fraction", measuresEffect: false },
  pixConversationsPerFeatureUserPerMonth: { unit: "count", measuresEffect: false },
  aiCostPerConversation: { unit: "brl", measuresEffect: false },
  pixValuePerFeatureUserPerMonth: { unit: "brl", measuresEffect: false },
  fraudAndErrorLossRate: { unit: "fraction", measuresEffect: false },
  squadMonthlyCost: { unit: "brl", measuresEffect: false },
  payrollChargeRate: { unit: "fraction", measuresEffect: false },
  revenueTaxRate: { unit: "fraction", measuresEffect: false },
  oneOffSecurityCost: { unit: "brl", measuresEffect: false },
};

// The keys in the order screens and exports list them: customers first,
// then revenue drivers, then costs.
export const RETENTION_ASSUMPTION_KEYS: AssumptionKey[] = [
  "activeCustomersAtStart",
  "baselineMonthlyRetention",
  "baselineRetentionTrendPerMonth",
  "chatbotUserShare",
  "chatbotPixAdoption",
  "retentionGainAmongFeatureUsers",
  "averageBalancePerCustomer",
  "monthlyYieldKeptOnBalances",
  "monthlyCardSpendPerCustomer",
  "interchangeRate",
  "pixConversationsPerFeatureUserPerMonth",
  "aiCostPerConversation",
  "pixValuePerFeatureUserPerMonth",
  "fraudAndErrorLossRate",
  "squadMonthlyCost",
  "payrollChargeRate",
  "revenueTaxRate",
  "oneOffSecurityCost",
];

// Checks text from outside (a URL, a JSON body) and tells the checker it is
// an AssumptionKey when the answer is true.
export function isAssumptionKey(text: string): text is AssumptionKey {
  return Object.hasOwn(RETENTION_TEMPLATE, text);
}
