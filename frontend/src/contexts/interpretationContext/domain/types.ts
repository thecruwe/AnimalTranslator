import type { EventRef, Params } from '@/contexts/adaptationContext/public';
import type { EvidenceLevel, RuleSource } from '@/contexts/knowledgeContext/public';

export interface SignalInput {
  features: string[];
  text?: string;
}

export interface FeatureRef {
  code: string;
  label: string;
}

type PhraseRef = FeatureRef & { phrase: string };

export interface Breakdown {
  baseWeight: number;
  sourceBonus: number;
  /** Коды источников, за которые дана прибавка */
  bonusSources: string[];
  sourceStrength: number;
  featureMatch: number;
  contextFit: number;
  multiplier: number;
  /** Произведение множителей до потолка */
  raw: number;
  ceiling: number;
  capped: boolean;
}

/** Трактовка или альтернатива. */
export interface Candidate {
  ruleId: string;
  interpretation: string;
  confidence: number;
  grade: 'high' | 'medium' | 'low';
  evidenceLevel: EvidenceLevel;
  breakdown: Breakdown;
  matched: (FeatureRef & { role: 'required' | 'supporting' })[];
  missingSupporting: FeatureRef[];
  unaccountedContext: FeatureRef[];
  sources: RuleSource[];
  adaptationEvents: EventRef[];
}

/** Правило, которому не хватило обязательных признаков. */
export interface IncompleteRule {
  ruleCode: string;
  matched: FeatureRef[];
  missing: FeatureRef[];
}

export interface Interpretation {
  id: string;
  createdAt: string;
  input: SignalInput;
  outcome: 'interpreted' | 'insufficient_data' | 'no_species_data';
  species: { id: string; name: string };
  parsed: {
    signals: FeatureRef[];
    context: FeatureRef[];
    text: { recognized: PhraseRef[]; negated: PhraseRef[]; unrecognizedWords: string[] } | null;
    /** Отмечено в форме, а в тексте отрицается */
    conflicts: FeatureRef[];
  };
  interpretation: Candidate | null;
  alternatives: Candidate[];
  belowThreshold: Candidate[];
  incomplete: IncompleteRule[];
  reasons: { code: string; message: string }[];
  params: Params;
  /** Отзывы на эту трактовку: на каждое правило не больше одного */
  feedback: FeedbackResult[];
}

export type Verdict = 'fits' | 'doesnt_fit';

export interface FeedbackResult {
  eventId: string;
  ruleId: string;
  verdict: Verdict;
  before: number;
  after: number;
}
