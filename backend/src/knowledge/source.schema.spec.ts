import { newQuoteSchema, newSourceSchema } from './source.schema.js';

// Вымышленный источник: существует только внутри теста
const SOURCE = {
  citation: 'Тест',
  authors: 'Тест',
  year: 2020,
  title: 'Тест',
  url: 'https://example.com',
  evidenceLevel: 'B',
  verification: 'unverified',
};
const QUOTE = { quote: 'test', locator: 'с. 1', paraphraseRu: 'тест' };

const messages = (change: object) =>
  newSourceSchema.safeParse({ ...SOURCE, ...change }).error?.issues.map((i) => i.message) ?? [];

describe('source schema', () => {
  afterEach(() => vi.useRealTimers());

  it.each([
    ['citation', 1000, (n: number) => 'а'.repeat(n)],
    ['authors', 500, (n: number) => 'а'.repeat(n)],
    ['title', 500, (n: number) => 'а'.repeat(n)],
    ['verificationNote', 1000, (n: number) => 'а'.repeat(n)],
    ['doi', 200, (n: number) => '10.1234/'.padEnd(n, 'a')],
    ['url', 2000, (n: number) => 'https://example.com/'.padEnd(n, 'a')],
  ])('limits the length of %s to %i', (field, max, make) => {
    expect(messages({ [field]: make(max) })).toEqual([]);
    expect(messages({ [field]: make(max + 1) })).toEqual([`не длиннее ${max} символов`]);
  });

  it.each([
    ['quote', 3000],
    ['locator', 300],
    ['paraphraseRu', 3000],
  ])('limits the length of %s to %i', (field, max) => {
    expect(newQuoteSchema.safeParse({ ...QUOTE, [field]: 'а'.repeat(max) }).success).toBe(true);
    expect(newQuoteSchema.safeParse({ ...QUOTE, [field]: 'а'.repeat(max + 1) }).success).toBe(false);
  });

  it('accepts years from 1800 to the current one, and the current one changes with time', () => {
    vi.useFakeTimers({ now: new Date(2030, 5, 1) });
    expect([1800, 2030].flatMap((year) => messages({ year }))).toEqual([]);
    for (const year of [1799, 2031]) expect(messages({ year })).toEqual(['год — от 1800 до текущего']);
    vi.setSystemTime(new Date(2031, 0, 2));
    expect(messages({ year: 2031 })).toEqual([]);
  });
});
