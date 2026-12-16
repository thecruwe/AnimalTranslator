import { PARAMS } from '../shared/params.js';
import { nextMultiplier, type Verdict } from './multiplier.js';

const repeat = (verdict: Verdict, times: number) => {
  const steps = [1];
  for (let i = 0; i < times; i++) steps.push(nextMultiplier(steps.at(-1)!, verdict));
  return steps;
};

describe('nextMultiplier', () => {
  it.each<[Verdict, number]>([
    ['fits', PARAMS.multiplier.max],
    ['doesnt_fit', PARAMS.multiplier.min],
  ])('100 answers "%s" approach the limit but never cross it', (verdict, limit) => {
    const steps = repeat(verdict, 100);
    expect(Math.max(...steps)).toBeLessThanOrEqual(PARAMS.multiplier.max);
    expect(Math.min(...steps)).toBeGreaterThanOrEqual(PARAMS.multiplier.min);
    expect(steps.at(-1)).toBeCloseTo(limit, 5);
  });

  it('each next answer changes less than the previous one', () => {
    const [a, b, c] = repeat('fits', 2);
    expect(b - a).toBeCloseTo(0.06);
    expect(c - b).toBeLessThan(b - a);
  });

  it('the order of answers matters slightly', () => {
    expect(nextMultiplier(nextMultiplier(1, 'fits'), 'doesnt_fit')).toBeCloseTo(0.988);
  });
});
