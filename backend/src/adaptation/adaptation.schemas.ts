import { z } from 'zod';
import { newQuoteSchema, newSourceSchema } from '../knowledge/index.js';

const speciesId = z.string().min(1).max(50);

export const speciesFilterSchema = speciesId.optional();
export const limitSchema = z.coerce.number().int().min(1).max(500).default(100);

/** Полный сброс — только явным scope: all. Забытый speciesId не должен сбросить всё. */
export const resetSchema = z
  .discriminatedUnion('scope', [
    z.strictObject({ scope: z.literal('species'), speciesId }),
    z.strictObject({ scope: z.literal('all') }),
  ])
  .meta({ example: { scope: 'species', speciesId: 'cat' } });

export const curatorSourceSchema = z
  .strictObject({
    ruleId: z.string().min(1).max(100).describe('id правила из GET /api/species/{id}'),
    source: newSourceSchema,
    quote: newQuoteSchema,
  })
  .meta({
    example: {
      ruleId: '5b0c9f0e-6f0f-4d0e-9a53-0d8f5f3a1c11',
      source: {
        citation: 'Автор и др., год. Название. Журнал',
        authors: 'Автор А., Автор Б.',
        year: 2024,
        title: 'Название статьи',
        url: 'https://example.com/article',
        evidenceLevel: 'B',
        verification: 'unverified',
        verificationNote: 'Вымышленный пример, такой статьи нет',
      },
      quote: {
        quote: 'Дословная цитата на языке оригинала',
        locator: 'Раздел 3, абзац 2',
        paraphraseRu: 'Пересказ на русском',
      },
    },
  });
