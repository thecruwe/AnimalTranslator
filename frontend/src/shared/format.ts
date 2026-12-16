/** Число из API: не меньше двух знаков после точки и не больше трёх — как их округляет бэкенд. */
export const formatNumber = (value: number) =>
  value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 3 });

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleString('ru-RU', { dateStyle: 'short', timeStyle: 'short' });

const pluralRules = new Intl.PluralRules('ru');

/** plural(2, ['правило', 'правила', 'правил']) → «2 правила» */
export function plural(count: number, [one, few, many]: [string, string, string]) {
  const form = pluralRules.select(count);
  return `${count} ${form === 'one' ? one : form === 'few' ? few : many}`;
}
