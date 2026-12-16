import { z } from 'zod';
import { hasLink, NO_LINK_MESSAGE, quoteFields, sourceFields, text } from '../knowledge/source.schema.js';

// Формат seed-файлов: sources.json — список источников, species/<вид>.json — вид со словарём признаков и правилами.
// Объекты строгие: опечатка в названии поля — ошибка, а не молча потерянные данные.

const code = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'код — строчные латинские буквы, цифры и дефисы')
  .refine((c) => !c.startsWith('cur-'), 'префикс «cur-» зарезервирован за записями куратора');

const sourceSchema = z.strictObject({ code, ...sourceFields }).refine(hasLink, NO_LINK_MESSAGE);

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
    .array(z.strictObject({ source: code, ...quoteFields }))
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
