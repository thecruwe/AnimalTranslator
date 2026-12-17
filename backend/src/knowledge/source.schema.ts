import { z } from 'zod';

// Требования к источнику и цитате. Одни и те же для seed и для куратора.

const tooLong = (max: number) => `не длиннее ${max} символов`;

export const text = z.string().trim().min(1, 'пустая строка');

/** Текст с ограничением длины: куратор без входа не должен заливать в базу мегабайты. */
const textUpTo = (max: number) => text.max(max, tooLong(max));

/** Необязательная ссылка. Пустая строка — то же, что отсутствие ссылки. */
const link = (schema: z.ZodType<string>) =>
  z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? undefined : v), schema.optional()).optional();

// Текущий год берём при каждой проверке, а не при старте: сервер может работать и после Нового года
const year = z
  .int()
  .refine((y) => y >= 1800 && y <= new Date().getFullYear(), 'год — от 1800 до текущего')
  .describe('От 1800 до текущего года');

export const sourceFields = {
  citation: textUpTo(1000),
  authors: textUpTo(500),
  year,
  title: textUpTo(500),
  doi: link(z.string().max(200, tooLong(200)).regex(/^10\.\d{4,9}(\.\d+)*\/\S+$/, 'DOI пишется без адреса сайта: 10.xxxx/...')),
  isbn: link(z.string().regex(/^((\d-?){9}[\dX]|(\d-?){12}\d)$/, 'ISBN — 10 или 13 цифр, можно с дефисами')),
  url: link(z.url({ protocol: /^https?$/, error: 'нужен адрес http(s)://...' }).max(2000, tooLong(2000))),
  evidenceLevel: z.enum(['A', 'B', 'C']),
  verification: z.enum(['verified', 'unverified']),
  verificationNote: textUpTo(1000).optional(),
};

export const quoteFields = { quote: textUpTo(3000), locator: textUpTo(300), paraphraseRu: textUpTo(3000) };

/** Проверка для .refine(): у источника есть хотя бы одна ссылка. */
export const hasLink = (s: { doi?: string; isbn?: string; url?: string }) => Boolean(s.doi ?? s.isbn ?? s.url);
export const NO_LINK_MESSAGE = 'у источника нет ни одной ссылки: укажи doi, isbn или url';

/** Новый источник от куратора. Код и происхождение проставляет приложение. */
export const newSourceSchema = z.strictObject(sourceFields).refine(hasLink, NO_LINK_MESSAGE);
export const newQuoteSchema = z.strictObject(quoteFields);

export type NewSource = z.infer<typeof newSourceSchema>;
export type NewQuote = z.infer<typeof newQuoteSchema>;
