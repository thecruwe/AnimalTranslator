import type { EvidenceLevel, RuleSource } from '../model/types';

/** Все исходные источники на английском. Язык источников куратора неизвестен. */
export const originalLang = (origin: RuleSource['origin']) => (origin === 'seed' ? 'en' : undefined);

/** Что значит уровень доказательности источника. */
export const EVIDENCE_LEVELS: Record<EvidenceLevel, string> = {
  A: 'исследование с контролем или проверенная шкала',
  B: 'наблюдение или обзор',
  C: 'упоминание или косвенное подтверждение',
};
