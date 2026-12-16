import { z } from 'zod';

// Требования к источнику и цитате. Одни и те же для seed и для куратора.

export const text = z.string().trim().min(1, 'пустая строка');

/** Необязательная ссылка. Пустая строка — то же, что отсутствие ссылки. */
const link = (schema: z.ZodType<string>) =>
  z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? undefined : v), schema.optional()).optional();

export const sourceFields = {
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
};

export const quoteFields = { quote: text, locator: text, paraphraseRu: text };

/** Проверка для .refine(): у источника есть хотя бы одна ссылка. */
export const hasLink = (s: { doi?: string; isbn?: string; url?: string }) => Boolean(s.doi ?? s.isbn ?? s.url);
export const NO_LINK_MESSAGE = 'у источника нет ни одной ссылки: укажи doi, isbn или url';

/** Новый источник от куратора. Код и происхождение проставляет приложение. */
export const newSourceSchema = z.strictObject(sourceFields).refine(hasLink, NO_LINK_MESSAGE);
export const newQuoteSchema = z.strictObject(quoteFields);

export type NewSource = z.infer<typeof newSourceSchema>;
export type NewQuote = z.infer<typeof newQuoteSchema>;
