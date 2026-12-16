import type { EvidenceLevel } from './types';

/** Что значит уровень доказательности источника. */
export const EVIDENCE_LEVELS: Record<EvidenceLevel, string> = {
  A: 'исследование с контролем или проверенная шкала',
  B: 'наблюдение или обзор',
  C: 'упоминание или косвенное подтверждение',
};
