import { z } from 'zod';

// Формат seed-файлов: sources.json — список источников, species/<вид>.json — вид со словарём признаков и правилами.
// Объекты строгие: опечатка в названии поля — ошибка, а не молча потерянные данные.

const text = z.string().trim().min(1, 'пустая строка');
const code = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'код — строчные латинские буквы, цифры и дефисы')
  .refine((c) => !c.startsWith('cur-'), 'префикс «cur-» зарезервирован за записями куратора');

/** Необязательная ссылка. Пустая строка — то же, что отсутствие ссылки. */
const link = (schema: z.ZodType<string>) =>
  z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? undefined : v), schema.optional()).optional();

const sourceSchema = z
  .strictObject({
    code,
    citation: text,
    authors: text,
    year: z.int(),
    title: text,
    doi: link(z.string().regex(/^10\.\d{4,9}(\.\d+)*\/\S+$/, 'DOI пишется без адреса сайта: 10.xxxx/...')),
    isbn: link(z.string().regex(/^((\d-?){9}[\dX]|(\d-?){12}\d)$/, 'ISBN — 10 или 13 цифр, можно с дефисами')),
    url: link(z.url({ protocol: /^https?$/, error: 'нужен адрес http(s)://...' })),
    evidenceLevel: z.enum(['A', 'B', 'C']),
    verification: z.enum(['verified', 'unverified']),
    verificationNote: text.optional(),
  })
  .refine((s) => s.doi ?? s.isbn ?? s.url, 'у источника нет ни одной ссылки: укажи doi, isbn или url');

const featureSchema = z.strictObject({
  code,
  kind: z.enum(['signal', 'context']),
  category: text,
  label: text,
  synonyms: z.array(text),
});

const ruleSchema = z.strictObject({
  code,
  interpretation: text,
  baseWeight: z.number().min(0).max(1),
  conditions: z
    .array(z.strictObject({ feature: code, role: z.enum(['required', 'supporting']) }))
    .min(1, 'у правила нет ни одного условия'),
  sources: z
    .array(z.strictObject({ source: code, quote: text, locator: text, paraphraseRu: text }))
    .min(1, 'у правила нет ни одного источника'),
});

export const sourcesFileSchema = z.array(sourceSchema);

export const speciesFileSchema = z.strictObject({
  id: code,
  name: text,
  latinName: text,
  features: z.array(featureSchema),
  rules: z.array(ruleSchema),
});

export interface SeedData {
  sources: z.infer<typeof sourcesFileSchema>;
  species: z.infer<typeof speciesFileSchema>[];
}
