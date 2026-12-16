import { PARAMS } from '../../shared/params.js';
import { parseText } from './parse-text.js';
import type {
  Candidate,
  EngineFeature,
  EngineRule,
  EngineSource,
  EvidenceLevel,
  FeatureRef,
  InterpretationResult,
  ParsedInput,
  Reason,
  RuleAdaptation,
  SignalInput,
  SpeciesKnowledge,
} from './types.js';

const NO_ADAPTATION: RuleAdaptation = { multiplier: 1, events: [] };

/**
 * Трактует сигнал по правилам одного вида. Чистая функция: тот же ввод и те же данные дают тот же ответ.
 * adaptations — по id правила; нет записи — множитель 1.
 */
export function interpret(
  species: SpeciesKnowledge,
  input: SignalInput,
  adaptations: ReadonlyMap<string, RuleAdaptation> = new Map(),
): InterpretationResult {
  const dictionary = new Map(species.features.filter((f) => f.status === 'active').map((f) => [f.code, f]));
  const parsed = parseInput(input, dictionary);
  const entered = new Set([...parsed.signals, ...parsed.context].map((f) => f.code));
  const result: InterpretationResult = {
    outcome: 'insufficient_data',
    species: { id: species.id, name: species.name },
    parsed,
    interpretation: null,
    alternatives: [],
    belowThreshold: [],
    incomplete: [],
    reasons: [],
  };

  const rules = species.rules.flatMap((rule) => usableRule(rule, dictionary));
  if (rules.length === 0) {
    const message = `Для вида «${species.name}» в базе нет правил с источниками.`;
    return { ...result, outcome: 'no_species_data', reasons: [{ code: 'no_species_data', message }] };
  }

  const scored: { candidate: Candidate; requiredCount: number }[] = [];
  for (const rule of rules) {
    const required = rule.conditions.filter((c) => c.role === 'required');
    const missing = required.filter((c) => !entered.has(c.feature));
    if (missing.length === 0) {
      const adaptation = adaptations.get(rule.id) ?? NO_ADAPTATION;
      scored.push({ candidate: score(rule, parsed, dictionary, adaptation), requiredCount: required.length });
    } else if (missing.length < required.length) {
      const ref = (c: { feature: string }) => toRef(dictionary.get(c.feature)!);
      const matched = required.filter((c) => entered.has(c.feature));
      result.incomplete.push({ ruleCode: rule.code, matched: matched.map(ref), missing: missing.map(ref) });
    }
  }
  result.incomplete.sort((a, b) => a.missing.length - b.missing.length || compare(a.ruleCode, b.ruleCode));

  // При равной уверенности выше правило с большим числом обязательных условий: оно точнее описывает ситуацию.
  // Код правила в конце — чтобы порядок не зависел от порядка строк в базе
  const candidates = scored
    .sort(
      (a, b) =>
        b.candidate.confidence - a.candidate.confidence ||
        b.requiredCount - a.requiredCount ||
        compare(a.candidate.ruleCode, b.candidate.ruleCode),
    )
    .map((s) => s.candidate);
  const enough = candidates.filter((c) => c.confidence >= PARAMS.insufficientDataThreshold);
  result.belowThreshold = candidates.slice(enough.length);

  if (enough.length === 0) return { ...result, reasons: explainInsufficient(result, dictionary) };
  const [interpretation, ...alternatives] = enough;
  return { ...result, outcome: 'interpreted', interpretation, alternatives };
}

function parseInput({ features, text }: SignalInput, dictionary: Map<string, EngineFeature>): ParsedInput {
  const selected = new Set(features);
  const parsedText = text?.trim() ? parseText(text, [...dictionary.values()]) : null;
  const codes = new Set([...selected, ...(parsedText?.recognized.map((f) => f.code) ?? [])]);
  // Порядок — как в словаре, а не как во вводе: от порядка отметок ответ не зависит
  const known = [...dictionary.values()].filter((f) => codes.has(f.code));
  return {
    signals: known.filter((f) => f.kind === 'signal').map(toRef),
    context: known.filter((f) => f.kind === 'context').map(toRef),
    unknown: [...selected].filter((code) => !dictionary.has(code)).sort(compare),
    text: parsedText,
    conflicts: (parsedText?.negated ?? []).filter((f) => selected.has(f.code)).map(toRef),
  };
}

/**
 * Оставляет от правила только действующие данные. Правило не применяется совсем, если отозвано оно само,
 * его обязательный признак или все его источники. Отозванный дополнительный признак просто не учитывается.
 */
function usableRule(rule: EngineRule, dictionary: Map<string, EngineFeature>): EngineRule[] {
  const sources = rule.sources.filter((s) => s.status === 'active');
  const conditions = rule.conditions.filter((c) => dictionary.has(c.feature));
  const lostRequired = rule.conditions.some((c) => c.role === 'required' && !dictionary.has(c.feature));
  const hasRequired = conditions.some((c) => c.role === 'required');
  if (rule.status !== 'active' || sources.length === 0 || lostRequired || !hasRequired) return [];
  return [{ ...rule, conditions, sources }];
}

function score(
  rule: EngineRule,
  parsed: ParsedInput,
  dictionary: Map<string, EngineFeature>,
  { multiplier, events }: RuleAdaptation,
): Candidate {
  const entered = new Set([...parsed.signals, ...parsed.context].map((f) => f.code));
  const matched = rule.conditions.filter((c) => entered.has(c.feature));
  const weight = (conditions: EngineRule['conditions']) =>
    conditions.reduce((sum, c) => sum + PARAMS.featureWeight[c.role], 0);
  const unaccountedContext = parsed.context.filter((f) => !rule.conditions.some((c) => c.feature === f.code));

  const featureMatch = weight(matched) / weight(rule.conditions);
  const contextFit =
    parsed.context.length === 0
      ? 1
      : 1 - PARAMS.contextPenalty * (unaccountedContext.length / parsed.context.length);
  const bonusSources = rule.sources.filter((s) => s.origin === 'curator' && s.verification === 'verified');
  const sourceBonus = Math.min(bonusSources.length * PARAMS.sourceBonus.perSource, PARAMS.sourceBonus.max);
  const sourceStrength = rule.baseWeight + sourceBonus;
  const raw = sourceStrength * featureMatch * contextFit * multiplier;
  const evidenceLevel = bestLevel(rule.sources);
  const ceiling = PARAMS.confidenceCeiling[evidenceLevel];
  const confidence = round(Math.min(raw, ceiling));

  return {
    ruleId: rule.id,
    ruleCode: rule.code,
    interpretation: rule.interpretation,
    confidence,
    grade: toGrade(confidence),
    evidenceLevel,
    breakdown: {
      baseWeight: rule.baseWeight,
      sourceBonus: round(sourceBonus),
      bonusSources: bonusSources.map((s) => s.code),
      sourceStrength: round(sourceStrength),
      featureMatch: round(featureMatch),
      contextFit: round(contextFit),
      multiplier: round(multiplier),
      raw: round(raw),
      ceiling,
      capped: raw > ceiling,
    },
    matched: matched.map((c) => ({ ...toRef(dictionary.get(c.feature)!), role: c.role })),
    missingSupporting: rule.conditions
      .filter((c) => !entered.has(c.feature))
      .map((c) => toRef(dictionary.get(c.feature)!)),
    unaccountedContext,
    sources: rule.sources.map(({ status: _status, ...source }) => source),
    adaptationEvents: events,
  };
}

/** Уровень правила — лучший среди проверенных источников. Непроверенные его не поднимают (ADR 0008). */
function bestLevel(sources: EngineSource[]): EvidenceLevel {
  const levels = sources.filter((s) => s.verification === 'verified').map((s) => s.evidenceLevel);
  return levels.sort(compare)[0] ?? 'C';
}

function explainInsufficient(
  { parsed, belowThreshold, incomplete }: InterpretationResult,
  dictionary: Map<string, EngineFeature>,
): Reason[] {
  const reasons: Reason[] = [];
  const add = (code: Reason['code'], message: string) => reasons.push({ code, message });
  const list = (features: FeatureRef[]) => features.map((f) => `«${f.label}»`).join(', ');

  if (parsed.unknown.length > 0) {
    add('unknown_features', `Этих признаков нет в словаре вида: ${parsed.unknown.join(', ')}.`);
  }
  if (parsed.signals.length === 0) {
    if (parsed.context.length > 0) add('no_signal', 'Указан только контекст. Добавьте сам сигнал: звук, позу или движение.');
    else {
      const examples = [...dictionary.values()].filter((f) => f.kind === 'signal').slice(0, 3);
      add('nothing_recognized', `Не нашли ни одного знакомого признака. Отметьте их в списке, например: ${list(examples)}.`);
    }
  }
  if (belowThreshold.length > 0) {
    const [best] = belowThreshold;
    const hint = best.missingSupporting.length > 0 ? ` Помогло бы уточнение: ${list(best.missingSupporting)}.` : '';
    add(
      'below_threshold',
      `Лучшее совпадение слишком слабое: ${best.confidence} при пороге ${PARAMS.insufficientDataThreshold}.${hint}`,
    );
  }
  for (const { matched, missing } of incomplete) {
    add('missing_required', `К ${list(matched)} не хватает обязательных признаков: ${list(missing)}.`);
  }
  if (reasons.length === 0) add('no_matching_rule', 'В базе нет правила для такого сигнала.');
  return reasons;
}

const toRef = ({ code, label }: FeatureRef): FeatureRef => ({ code, label });

/** Сравнение строк без учёта локали машины. */
const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** Три знака: точнее экспертные веса всё равно не бывают, и 0.1 + 0.2 не влияет на сравнение с порогом. */
const round = (value: number) => Math.round(value * 1000) / 1000;

function toGrade(confidence: number): Candidate['grade'] {
  const { high, medium } = PARAMS.confidenceGrade;
  if (confidence >= high) return 'high';
  return confidence >= medium ? 'medium' : 'low';
}
