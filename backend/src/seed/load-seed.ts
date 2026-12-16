import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { type SeedData, sourcesFileSchema, speciesFileSchema } from './seed.schema.js';

/**
 * Читает и проверяет seed-файлы. Бросает одну ошибку со списком найденных проблем.
 * Ссылки между файлами проверяются, только когда формат всех файлов верный.
 */
export function loadSeed(dir: string): SeedData {
  const errors: string[] = [];

  const read = <T>(file: string, schema: z.ZodType<T>): T | undefined => {
    let json: unknown;
    try {
      json = JSON.parse(readFileSync(join(dir, file), 'utf8').replace(/^\uFEFF/, '')); // BOM добавляет PowerShell
    } catch (e) {
      errors.push(`${file}: не удалось прочитать JSON (${(e as Error).message})`);
      return undefined;
    }
    const result = schema.safeParse(json, { error: z.locales.ru().localeError });
    if (result.success) return result.data;
    errors.push(...result.error.issues.map((i) => `${file}: ${describePath(json, i.path)}${i.message}`));
    return undefined;
  };

  const sources = read('sources.json', sourcesFileSchema);
  const species = readdirSync(join(dir, 'species'))
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => read(`species/${f}`, speciesFileSchema))
    .filter((s) => s !== undefined);

  // Ссылки между файлами проверяем, только когда сами файлы в порядке: иначе одна ошибка потянет за собой ложные
  if (sources && errors.length === 0) errors.push(...checkReferences({ sources, species }));
  if (!sources || errors.length > 0) {
    throw new Error(`Seed-данные не прошли проверку, ошибок: ${errors.length}\n- ${errors.join('\n- ')}`);
  }
  return { sources, species };
}

function checkReferences({ sources, species }: SeedData): string[] {
  const errors: string[] = [];
  const unique = (where: string, what: string, values: string[]) => {
    const repeated = new Set(values.filter((v, i) => values.indexOf(v) !== i));
    for (const value of repeated) errors.push(`${where}: ${what} «${value}» встречается несколько раз`);
  };

  const sourceCodes = sources.map((s) => s.code);
  unique('sources.json', 'источник', sourceCodes);
  unique('species', 'вид', species.map((s) => s.id));

  for (const { id, features, rules } of species) {
    const featureCodes = features.map((f) => f.code);
    unique(`вид «${id}»`, 'признак', featureCodes);
    unique(`вид «${id}»`, 'правило', rules.map((r) => r.code));

    for (const rule of rules) {
      const where = `вид «${id}», правило «${rule.code}»`;
      unique(where, 'признак', rule.conditions.map((c) => c.feature));
      unique(where, 'источник', rule.sources.map((s) => s.source));
      for (const { feature } of rule.conditions) {
        if (featureCodes.includes(feature)) continue;
        const owner = species.find((s) => s.features.some((f) => f.code === feature));
        errors.push(`${where}: признака «${feature}» нет в словаре вида${owner ? `, это признак вида «${owner.id}»` : ''}`);
      }
      for (const { source } of rule.sources) {
        if (!sourceCodes.includes(source)) errors.push(`${where}: источника «${source}» нет в sources.json`);
      }
    }
  }
  return errors;
}

/** Путь к ошибке с кодами вместо номеров: «rules[rule-1].sources: ». */
function describePath(json: unknown, path: PropertyKey[]): string {
  let node = json as any;
  let result = '';
  for (const key of path) {
    node = node?.[key];
    result += typeof key === 'number' ? `[${node?.code ?? key}]` : `${result && '.'}${String(key)}`;
  }
  return result && `${result}: `;
}
