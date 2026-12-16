import type { NewCuratorSource } from '../../../domain/types';

export const emptySource = (): NewCuratorSource['source'] => ({
  citation: '',
  authors: '',
  year: null,
  title: '',
  doi: '',
  isbn: '',
  url: '',
  evidenceLevel: 'B',
  verification: 'unverified',
});

export const emptyQuote = (): NewCuratorSource['quote'] => ({ quote: '', locator: '', paraphraseRu: '' });

/** Ошибки обязательных полей. Ключ — путь поля, как в ответе API: «source.title». */
export function validateNewSource({ source, quote }: Pick<NewCuratorSource, 'source' | 'quote'>) {
  const errors: Record<string, string> = {};
  const isEmpty = (value: string | number | null) => String(value ?? '').trim() === '';
  for (const key of ['title', 'authors', 'year', 'citation'] as const) {
    if (isEmpty(source[key])) errors[`source.${key}`] = 'Заполните поле';
  }
  for (const key of ['quote', 'locator', 'paraphraseRu'] as const) {
    if (isEmpty(quote[key])) errors[`quote.${key}`] = 'Заполните поле';
  }
  if (isEmpty(source.url) && isEmpty(source.doi) && isEmpty(source.isbn)) {
    errors['source.url'] = 'Нужна хотя бы одна ссылка: адрес, DOI или ISBN';
  }
  return errors;
}
