import { formatConfidence } from '../../../../utils/format';
import type { Candidate, Interpretation } from '../../domain/types';

/**
 * Трактовки с той же уверенностью, что у основной. Сравниваем показанные числа: если на экране 0.48 и 0.48,
 * разницу в тысячных тоже нужно объяснить.
 */
export function findTied({ interpretation, alternatives }: Interpretation): Candidate[] {
  if (!interpretation) return [];
  const shown = formatConfidence(interpretation.confidence);
  return alternatives.filter((c) => formatConfidence(c.confidence) === shown);
}
