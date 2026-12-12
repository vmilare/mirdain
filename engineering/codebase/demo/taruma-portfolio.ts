import type { CompanyDetails } from "../src/domain/company-details.ts";
import type { Company, NewUser, ProductDetails } from "../src/domain/portfolio.ts";

// Tarumã's company, people, products and monthly product figures, for the
// demo. EVERYTHING here is fictional (core principle 6). The figures are
// consistent with each other: each month's active users are last month's,
// plus new users, minus churned users. Digital account's latest month lands
// on the Pix case's own starting point (2026-11-18), so the case and the
// product tell one story: 4,000,000 active customers, 98.5% monthly
// retention, and R$ 22.40 of revenue per active user (R$ 14.00 kept on a
// R$ 2,000 balance plus R$ 8.40 of interchange on R$ 1,200 of card spend).
// Every month's revenue is built from those drivers (DIGITAL_ACCOUNT_DRIVERS).
// Retention slides about 0.03 points a month over the year, the erosion the
// case assumes if nothing is done. Cost to serve ends at R$ 4.80 per user,
// CAC at R$ 53.

export const DEMO_COMPANY: Company = {
  name: "Tarumã",
  legalType: "Payment institution",
  createdOn: "2026-10-20",
};

// Its registration details for Company › Overview. All fictional (core
// principle 6): the people, the address and the website (.example is a
// domain reserved for examples, so it can never be a real company's).
export const DEMO_COMPANY_DETAILS: CompanyDetails = {
  headquarters: "Avenida das Palmeiras, 1200, São Paulo, SP, Brazil",
  founded: "2019",
  website: "taruma.example",
  description:
    "Tarumã is a Brazilian payment institution with a digital payment account for individuals: Pix, a debit and prepaid card, bill payments and an in-app AI assistant that answers customers' questions. Customer balances are held at the Banco Central and in federal government bonds. Through a partner bank, it offers personal loans in the app and earns a share of their revenue. It was founded in 2019 and is based in São Paulo.",
  tags: ["Payment institution", "Digital account", "Pix", "Embedded credit"],
  officers: [
    { role: "Founder and CEO", name: "Helena Prado" },
    { role: "Chief Financial Officer", name: "Marcos Vieira" },
    { role: "Chief Technology Officer", name: "Juliana Ramos" },
    { role: "Head of Product", name: "Rafael Costa" },
    { role: "Head of FP&A", name: "Carla Mendes" },
  ],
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
  { month: "2025-11", activeUsers: "3492714", newUsers: "92000", churnedUsers: "40259", revenue: "74847417.74", costToServe: "17680901.85", acquisitionSpend: "4968000.00", nps: "44" },
  { month: "2025-12", activeUsers: "3538801", newUsers: "88000", churnedUsers: "41913", revenue: "76098571.09", costToServe: "17842469.31", acquisitionSpend: "4747600.00", nps: "44" },
  { month: "2026-01", activeUsers: "3590274", newUsers: "95000", churnedUsers: "43527", revenue: "77352246.02", costToServe: "18000914.38", acquisitionSpend: "5120500.00", nps: "45" },
  { month: "2026-02", activeUsers: "3639037", newUsers: "94000", churnedUsers: "45237", revenue: "78640445.06", costToServe: "18163643.89", acquisitionSpend: "5061900.00", nps: "45" },
  { month: "2026-03", activeUsers: "3689093", newUsers: "97000", churnedUsers: "46944", revenue: "79918753.75", costToServe: "18320325.00", acquisitionSpend: "5218600.00", nps: "46" },
  { month: "2026-04", activeUsers: "3736397", newUsers: "96000", churnedUsers: "48696", revenue: "81186594.92", costToServe: "18470906.38", acquisitionSpend: "5160000.00", nps: "46" },
  { month: "2026-05", activeUsers: "3783956", newUsers: "98000", churnedUsers: "50441", revenue: "82803786.75", costToServe: "18612873.68", acquisitionSpend: "5262600.00", nps: "46" },
  { month: "2026-06", activeUsers: "3828737", newUsers: "97000", churnedUsers: "52219", revenue: "84032711.68", costToServe: "18746256.51", acquisitionSpend: "5204050.00", nps: "47" },
  { month: "2026-07", activeUsers: "3873752", newUsers: "99000", churnedUsers: "53985", revenue: "85238631.71", costToServe: "18871098.05", acquisitionSpend: "5306400.00", nps: "47" },
  { month: "2026-08", activeUsers: "3917970", newUsers: "100000", churnedUsers: "55782", revenue: "86830949.97", costToServe: "18992322.38", acquisitionSpend: "5355000.00", nps: "48" },
  { month: "2026-09", activeUsers: "3958376", newUsers: "98000", churnedUsers: "57594", revenue: "87994537.51", costToServe: "19100139.05", acquisitionSpend: "5243000.00", nps: "47" },
  { month: "2026-10", activeUsers: "4000000", newUsers: "101000", churnedUsers: "59376", revenue: "89133811.20", costToServe: "19100102.40", acquisitionSpend: "5353000.00", nps: "48" },
];

// The drivers of the digital account's revenue (PRD 04), per active user and
// month. Revenue above is exactly average users × (balance × yield kept +
// card spend × interchange), month by month. Balances and card spend grow a
// little; the yield kept moves with the Selic rate; interchange is capped by
// regulation, so it doesn't move.
export interface DemoDriverMonth {
  month: string;
  averageBalance: string;
  yieldKept: string;
  cardSpend: string;
  interchangeRate: string;
}

export const DIGITAL_ACCOUNT_DRIVERS: DemoDriverMonth[] = [
  { month: "2025-11", averageBalance: "1945", yieldKept: "0.0069", cardSpend: "1167", interchangeRate: "0.007" },
  { month: "2025-12", averageBalance: "1950", yieldKept: "0.0069", cardSpend: "1170", interchangeRate: "0.007" },
  { month: "2026-01", averageBalance: "1955", yieldKept: "0.0069", cardSpend: "1173", interchangeRate: "0.007" },
  { month: "2026-02", averageBalance: "1960", yieldKept: "0.0069", cardSpend: "1176", interchangeRate: "0.007" },
  { month: "2026-03", averageBalance: "1965", yieldKept: "0.0069", cardSpend: "1179", interchangeRate: "0.007" },
  { month: "2026-04", averageBalance: "1970", yieldKept: "0.0069", cardSpend: "1182", interchangeRate: "0.007" },
  { month: "2026-05", averageBalance: "1975", yieldKept: "0.00695", cardSpend: "1185", interchangeRate: "0.007" },
  { month: "2026-06", averageBalance: "1980", yieldKept: "0.00695", cardSpend: "1188", interchangeRate: "0.007" },
  { month: "2026-07", averageBalance: "1985", yieldKept: "0.00695", cardSpend: "1191", interchangeRate: "0.007" },
  { month: "2026-08", averageBalance: "1990", yieldKept: "0.0070", cardSpend: "1194", interchangeRate: "0.007" },
  { month: "2026-09", averageBalance: "1995", yieldKept: "0.0070", cardSpend: "1197", interchangeRate: "0.007" },
  { month: "2026-10", averageBalance: "2000", yieldKept: "0.0070", cardSpend: "1200", interchangeRate: "0.007" },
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
