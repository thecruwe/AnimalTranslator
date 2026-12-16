import { formatConfidence } from '../../../shared/lib/format';
import type { Candidate, Interpretation } from '../model/types';

/**
 * Трактовки с той же уверенностью, что у основной. Сравниваем показанные числа: если на экране 0.48 и 0.48,
 * разницу в тысячных тоже нужно объяснить.
 */
export function findTied({ interpretation, alternatives }: Interpretation): Candidate[] {
  if (!interpretation) return [];
  const shown = formatConfidence(interpretation.confidence);
  return alternatives.filter((c) => formatConfidence(c.confidence) === shown);
}

const requiredCount = (c: Candidate) => c.matched.filter((f) => f.role === 'required').length;

/** Почему основная стоит выше равной. Порядок задаёт движок: уверенность, затем число обязательных признаков. */
export function explainOrder(main: Candidate, next: Candidate): string {
  if (main.confidence > next.confidence) return 'Разница между ними меньше 0.01.';
  return requiredCount(main) > requiredCount(next)
    ? 'Первой стоит та, у которой совпало больше обязательных признаков.'
    : 'Обязательных признаков совпало поровну, поэтому порядок между ними условный.';
}
