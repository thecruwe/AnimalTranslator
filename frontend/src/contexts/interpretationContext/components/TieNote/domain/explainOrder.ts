import type { Candidate } from '../../../domain/types';

const requiredCount = (c: Candidate) => c.matched.filter((f) => f.role === 'required').length;

/** Почему основная стоит выше равной. Порядок задаёт движок: уверенность, затем число обязательных признаков. */
export function explainOrder(main: Candidate, next: Candidate): string {
  if (main.confidence > next.confidence) return 'Разница между ними меньше 0.01.';
  return requiredCount(main) > requiredCount(next)
    ? 'Первой стоит та, у которой совпало больше обязательных признаков.'
    : 'Обязательных признаков совпало поровну, поэтому порядок между ними условный.';
}
