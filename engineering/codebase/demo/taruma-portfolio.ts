import type { Company, NewUser, ProductDetails } from "../src/domain/portfolio.ts";

// Tarumã's company, people, products and monthly product figures, for the
// demo. EVERYTHING here is fictional (core principle 6). The figures are
// consistent with each other: each month's active users are last month's,
// plus new users, minus churned users. Digital account's latest month lands
// on PRD 01's illustrative catalog: R$ 8.40 of revenue and R$ 3.20 of cost to
// serve per active user, 97.5% monthly retention, a CAC of about R$ 53.

export const DEMO_COMPANY: Company = {
  name: "Tarumã",
  legalType: "Payment institution",
  createdOn: "2026-10-20",
};

// Rafael is the Head of Product: he manages access and enters the company's
// bar (decision log, 2026-11-18). Names match the approved mock.
export const DEMO_HEAD_OF_PRODUCT: NewUser = {
  id: "rafael-costa",
  name: "Rafael Costa",
  role: "head-of-product",
  addedOn: "2026-10-20",
  addedBy: "Rafael Costa",
};

// Who Rafael adds: Carla (FP&A) only reads; Ana builds the Pix case.
export const DEMO_FINANCE_NAME: string = "Carla Mendes";
export const DEMO_PM_USERS: string[] = ["Ana Souza"];

// The PM who proposes the Pix feature and signs the case's changes.
export const DEMO_PM_NAME: string = "Ana Souza";

export interface DemoProduct {
  id: string;
  details: ProductDetails;
}

export const DIGITAL_ACCOUNT: DemoProduct = {
  id: "digital-account",
  details: { name: "Digital account", description: "Payment account for individuals, with Pix and a card." },
};

export const PARTNER_CREDIT: DemoProduct = {
  id: "partner-credit",
  details: { name: "Partner credit", description: "Personal loans offered in the app through a partner bank." },
};

export const PIX_FEATURE_DESCRIPTION: string = "Send a Pix by asking the in-app AI chatbot, instead of going through the menus.";

// One month of a product's figures, as text (core principle 5): counts of
// customers, BRL per month, NPS from -100 to 100. activeUsers is the count
// at the end of the month.
export interface DemoMonth {
  month: string;
  activeUsers: string;
  newUsers: string;
  churnedUsers: string;
  revenue: string;
  costToServe: string;
  acquisitionSpend: string;
  nps: string;
}

export const METRICS_ENTERED_ON: string = "2026-11-05";

export const DIGITAL_ACCOUNT_MONTHS: DemoMonth[] = [
  { month: "2025-11", activeUsers: "1240625", newUsers: "56000", churnedUsers: "30375", revenue: "10068062.50", costToServe: "3929000.00", acquisitionSpend: "3080000.00", nps: "44" },
  { month: "2025-12", activeUsers: "1261609", newUsers: "52000", churnedUsers: "31016", revenue: "10281906.98", costToServe: "4003574.40", acquisitionSpend: "2964000.00", nps: "44" },
  { month: "2026-01", activeUsers: "1288069", newUsers: "58000", churnedUsers: "31540", revenue: "10500037.58", costToServe: "4079484.80", acquisitionSpend: "3132000.00", nps: "45" },
  { month: "2026-02", activeUsers: "1312867", newUsers: "57000", churnedUsers: "32202", revenue: "10734772.22", costToServe: "4161497.60", acquisitionSpend: "3078000.00", nps: "45" },
  { month: "2026-03", activeUsers: "1340045", newUsers: "60000", churnedUsers: "32822", revenue: "10973408.73", costToServe: "4244659.20", acquisitionSpend: "3180000.00", nps: "46" },
  { month: "2026-04", activeUsers: "1365544", newUsers: "59000", churnedUsers: "33501", revenue: "11215896.22", costToServe: "4328942.40", acquisitionSpend: "3186000.00", nps: "46" },
  { month: "2026-05", activeUsers: "1392405", newUsers: "61000", churnedUsers: "34139", revenue: "11458024.48", costToServe: "4412718.40", acquisitionSpend: "3233000.00", nps: "46" },
  { month: "2026-06", activeUsers: "1417595", newUsers: "60000", churnedUsers: "34810", revenue: "11699818.18", costToServe: "4496000.00", acquisitionSpend: "3240000.00", nps: "47" },
  { month: "2026-07", activeUsers: "1444155", newUsers: "62000", churnedUsers: "35440", revenue: "11941302.27", costToServe: "4578800.00", acquisitionSpend: "3286000.00", nps: "47" },
  { month: "2026-08", activeUsers: "1471051", newUsers: "63000", churnedUsers: "36104", revenue: "12190861.45", costToServe: "4664329.60", acquisitionSpend: "3276000.00", nps: "48" },
  { month: "2026-09", activeUsers: "1495275", newUsers: "61000", churnedUsers: "36776", revenue: "12431602.60", costToServe: "4746121.60", acquisitionSpend: "3294000.00", nps: "47" },
  { month: "2026-10", activeUsers: "1521893", newUsers: "64000", churnedUsers: "37382", revenue: "12672105.60", costToServe: "4827468.80", acquisitionSpend: "3392000.00", nps: "48" },
];

export const PARTNER_CREDIT_MONTHS: DemoMonth[] = [
  { month: "2025-11", activeUsers: "187990", newUsers: "8500", churnedUsers: "6510", revenue: "2056945.00", costToServe: "766679.50", acquisitionSpend: "816000.00", nps: "30" },
  { month: "2025-12", activeUsers: "189410", newUsers: "8000", churnedUsers: "6580", revenue: "2080846.36", costToServe: "773670.00", acquisitionSpend: "784000.00", nps: "30" },
  { month: "2026-01", activeUsers: "191781", newUsers: "9000", churnedUsers: "6629", revenue: "2106946.62", costToServe: "781441.55", acquisitionSpend: "855000.00", nps: "31" },
  { month: "2026-02", activeUsers: "193869", newUsers: "8800", churnedUsers: "6712", revenue: "2136851.59", costToServe: "790582.50", acquisitionSpend: "836000.00", nps: "31" },
  { month: "2026-03", activeUsers: "196284", newUsers: "9200", churnedUsers: "6785", revenue: "2167122.57", costToServe: "799813.65", acquisitionSpend: "864800.00", nps: "31" },
  { month: "2026-04", activeUsers: "198514", newUsers: "9100", churnedUsers: "6870", revenue: "2198307.05", costToServe: "809335.90", acquisitionSpend: "864500.00", nps: "32" },
  { month: "2026-05", activeUsers: "200966", newUsers: "9400", churnedUsers: "6948", revenue: "2229824.73", costToServe: "818934.00", acquisitionSpend: "874200.00", nps: "31" },
  { month: "2026-06", activeUsers: "203232", newUsers: "9300", churnedUsers: "7034", revenue: "2261671.54", costToServe: "828605.90", acquisitionSpend: "874200.00", nps: "32" },
  { month: "2026-07", activeUsers: "205619", newUsers: "9500", churnedUsers: "7113", revenue: "2293282.43", costToServe: "838144.55", acquisitionSpend: "883500.00", nps: "32" },
  { month: "2026-08", activeUsers: "208022", newUsers: "9600", churnedUsers: "7197", revenue: "2325790.53", costToServe: "847964.05", acquisitionSpend: "883200.00", nps: "33" },
  { month: "2026-09", activeUsers: "210141", newUsers: "9400", churnedUsers: "7281", revenue: "2356918.73", costToServe: "857234.15", acquisitionSpend: "883600.00", nps: "32" },
  { month: "2026-10", activeUsers: "212586", newUsers: "9800", churnedUsers: "7355", revenue: "2388407.55", costToServe: "866590.35", acquisitionSpend: "911400.00", nps: "33" },
];
