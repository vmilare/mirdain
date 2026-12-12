// The company's registration details (PRD 02, R1), shown on Company ›
// Overview the way a company profile shows them: where it is, since when,
// what it does, and who runs it. Content about the company, not UI text,
// so it's stored as entered (the demo's is fictional, core principle 6).

export interface CompanyOfficer {
  // e.g. "Founder and CEO".
  role: string;
  name: string;
}

export interface CompanyDetails {
  headquarters: string;
  // The year it was founded, e.g. "2019".
  founded: string;
  website: string;
  description: string;
  // Short labels for its sector, e.g. "Payment institution".
  tags: string[];
  officers: CompanyOfficer[];
}
