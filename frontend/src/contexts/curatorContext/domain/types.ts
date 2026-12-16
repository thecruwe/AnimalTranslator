import type { EvidenceLevel, Quote, Source } from '@/contexts/knowledgeContext/public';

export interface CuratorSource {
  batchId: string;
  status: 'active' | 'revoked';
  createdAt: string;
  revokedAt: string | null;
  rule: { id: string; code: string; interpretation: string; speciesId: string };
  source: Source;
  quote: Quote;
}

export interface NewCuratorSource {
  ruleId: string;
  source: {
    citation: string;
    authors: string;
    year: number | null;
    title: string;
    doi: string;
    isbn: string;
    url: string;
    evidenceLevel: EvidenceLevel;
    verification: Source['verification'];
  };
  quote: Quote;
}
