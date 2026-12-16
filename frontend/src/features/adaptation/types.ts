import type { EvidenceLevel, Quote, Source } from '../knowledge';

/** Событие журнала в том виде, в каком оно приходит вместе с трактовкой. */
export interface EventRef {
  id: string;
  seq: number;
  type: 'feedback_applied' | 'curator_added' | 'curator_revoked' | 'reset_species' | 'reset_all';
  /** Состав зависит от типа события */
  before: EventState | null;
  after: EventState | null;
  reason: string;
  createdAt: string;
}

interface EventState {
  multiplier?: number;
  sourceCode?: string;
  evidenceLevel?: EvidenceLevel;
  verification?: Source['verification'];
  multipliers?: { ruleId: string; multiplier: number }[];
  curatorBatchIds?: string[];
}

interface RuleRef {
  code: string;
  interpretation: string;
}

export interface JournalEvent extends EventRef {
  speciesId: string | null;
  rule: RuleRef | null;
}

export interface ChangedRule {
  ruleId: string;
  speciesId: string;
  multiplier: number;
  feedbackCount: number;
  rule: RuleRef | null;
}

export interface Params {
  confidenceCeiling: Record<EvidenceLevel, number>;
  sourceBonus: { perSource: number; max: number };
  featureWeight: { required: number; supporting: number };
  contextPenalty: number;
  multiplier: { min: number; max: number };
  feedbackStep: number;
  insufficientDataThreshold: number;
  confidenceGrade: { high: number; medium: number };
}

export interface ResetResult {
  eventId: string;
  resetRules: number;
  revokedSources: number;
}

export interface CuratorSource {
  batchId: string;
  status: 'active' | 'revoked';
  createdAt: string;
  revokedAt: string | null;
  rule: RuleRef & { id: string; speciesId: string };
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
