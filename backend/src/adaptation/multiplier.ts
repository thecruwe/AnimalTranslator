import { PARAMS } from '../shared/params.js';

export type Verdict = 'fits' | 'doesnt_fit';

/**
 * Множитель после отзыва: сдвиг на долю оставшегося расстояния до границы. Чем ближе граница, тем слабее эффект.
 * Math.min / Math.max страхуют от погрешности округления у самой границы.
 */
export function nextMultiplier(current: number, verdict: Verdict): number {
  const { min, max } = PARAMS.multiplier;
  return verdict === 'fits'
    ? Math.min(max, current + PARAMS.feedbackStep * (max - current))
    : Math.max(min, current - PARAMS.feedbackStep * (current - min));
}
