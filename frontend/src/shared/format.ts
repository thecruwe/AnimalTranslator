/** Число из API: не меньше двух знаков после точки и не больше трёх — как их округляет бэкенд. */
export const formatNumber = (value: number) =>
  value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 3 });

/**
 * Уверенность для сравнения на глаз: два знака, с отбрасыванием. При округлении 0.249 стало бы 0.25,
 * то есть числом, которое порог проходит. Точное значение есть в расчёте.
 */
export const formatConfidence = (value: number) => formatNumber(Math.floor(Math.round(value * 1000) / 10) / 100);

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' });

const pluralRules = new Intl.PluralRules('ru');

/** plural(2, ['правило', 'правила', 'правил']) → «2 правила» */
export function plural(count: number, [one, few, many]: [string, string, string]) {
  const form = pluralRules.select(count);
  return `${count} ${form === 'one' ? one : form === 'few' ? few : many}`;
}
