export type EvidenceLevel = 'A' | 'B' | 'C';

export interface Species {
  id: string;
  name: string;
  latinName: string;
  /** 0 — для вида пока нет данных */
  ruleCount: number;
}

export interface Feature {
  code: string;
  kind: 'signal' | 'context';
  category: string;
  label: string;
}

export interface Source {
  code: string;
  citation: string;
  authors: string;
  year: number;
  title: string;
  doi: string | null;
  isbn: string | null;
  url: string | null;
  evidenceLevel: EvidenceLevel;
  verification: 'verified' | 'unverified';
  verificationNote: string | null;
}

export interface Quote {
  quote: string;
  locator: string;
  paraphraseRu: string;
}

/** Источник вместе с цитатой, которой он подтверждает правило. */
export type RuleSource = Source & Quote & { origin: 'seed' | 'curator' };

export interface Rule {
  id: string;
  code: string;
  interpretation: string;
  sources: RuleSource[];
}

export interface SpeciesCatalog {
  id: string;
  name: string;
  features: Feature[];
  rules: Rule[];
}
