// Типы движка трактовки. Движок не зависит от Nest и Prisma: сервис передаёт ему данные одного вида.

type Status = 'active' | 'revoked';
export type EvidenceLevel = 'A' | 'B' | 'C';

export interface EngineFeature {
  code: string;
  kind: 'signal' | 'context';
  category: string;
  label: string;
  synonyms: string[];
  status: Status;
}

/** Источник вместе с цитатой, которой он подтверждает правило. */
export interface EngineSource {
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
  origin: 'seed' | 'curator';
  quote: string;
  locator: string;
  paraphraseRu: string;
  /** revoked, если отозван сам источник или его привязка к правилу */
  status: Status;
}

export interface EngineRule {
  id: string;
  code: string;
  interpretation: string;
  baseWeight: number;
  status: Status;
  conditions: { feature: string; role: 'required' | 'supporting' }[];
  sources: EngineSource[];
}

/** Всё, что известно об одном виде. Данные других видов движок не получает. */
export interface SpeciesKnowledge {
  id: string;
  name: string;
  features: EngineFeature[];
  rules: EngineRule[];
}

/** Событие журнала, повлиявшее на правило после последнего сброса. */
export interface AdjustmentEvent {
  id: string;
  seq: number;
  type: string;
  before: unknown;
  after: unknown;
  reason: string;
  createdAt: string;
}

export interface RuleAdaptation {
  multiplier: number;
  events: AdjustmentEvent[];
}

export interface SignalInput {
  /** Коды признаков из словаря вида: сигналы и контекст вместе */
  features: string[];
  text?: string;
}

export interface FeatureRef {
  code: string;
  label: string;
}

export interface ParsedText {
  recognized: (FeatureRef & { phrase: string })[];
  /** Признаки, которые в тексте отрицаются: «не шипит» */
  negated: (FeatureRef & { phrase: string })[];
  unrecognizedWords: string[];
}

export interface ParsedInput {
  signals: FeatureRef[];
  context: FeatureRef[];
  /** Коды, которых нет в словаре вида */
  unknown: string[];
  text: ParsedText | null;
  /** Признак отмечен в форме, а в тексте отрицается. Действует отмеченное в форме */
  conflicts: FeatureRef[];
}

export interface Breakdown {
  /** Исходная сила правила из seed */
  baseWeight: number;
  /** Прибавка за проверенные источники куратора */
  sourceBonus: number;
  /** Коды источников, за которые дана прибавка */
  bonusSources: string[];
  /** baseWeight + sourceBonus */
  sourceStrength: number;
  featureMatch: number;
  contextFit: number;
  multiplier: number;
  /** Произведение четырёх множителей до потолка */
  raw: number;
  ceiling: number;
  capped: boolean;
}

export interface Candidate {
  ruleId: string;
  ruleCode: string;
  interpretation: string;
  confidence: number;
  grade: 'high' | 'medium' | 'low';
  evidenceLevel: EvidenceLevel;
  breakdown: Breakdown;
  matched: (FeatureRef & { role: 'required' | 'supporting' })[];
  missingSupporting: FeatureRef[];
  /** Введённый контекст, которого нет в условиях правила */
  unaccountedContext: FeatureRef[];
  sources: Omit<EngineSource, 'status'>[];
  adaptationEvents: AdjustmentEvent[];
}

export interface Reason {
  code:
    | 'no_species_data'
    | 'unknown_features'
    | 'nothing_recognized'
    | 'no_signal'
    | 'below_threshold'
    | 'missing_required'
    | 'no_matching_rule';
  message: string;
}

export interface InterpretationResult {
  outcome: 'interpreted' | 'insufficient_data' | 'no_species_data';
  species: { id: string; name: string };
  parsed: ParsedInput;
  /** Лучшая трактовка. null, если данных недостаточно */
  interpretation: Candidate | null;
  alternatives: Candidate[];
  /** Правила, которые совпали, но не дотянули до порога */
  belowThreshold: Candidate[];
  /** Правила, которым не хватило обязательных признаков */
  incomplete: { ruleCode: string; matched: FeatureRef[]; missing: FeatureRef[] }[];
  /** Почему данных недостаточно. Пусто, если трактовка есть */
  reasons: Reason[];
}
