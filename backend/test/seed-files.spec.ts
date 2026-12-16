import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadSeed } from '../src/seed/load-seed.js';

// Вымышленные данные для тестов. Настоящие лежат в prisma/seed-data
const FIXTURES = join(import.meta.dirname, 'fixtures/seed-data');

describe('seed files', () => {
  let dir: string;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'seed-'));
    cpSync(FIXTURES, dir, { recursive: true });
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  /** Портит копию тестового файла и возвращает текст ошибки. */
  function errorAfter(file: string, change: (json: any) => void): string {
    const path = join(dir, file);
    const json = JSON.parse(readFileSync(path, 'utf8'));
    change(json);
    writeFileSync(path, JSON.stringify(json));
    try {
      loadSeed(dir);
    } catch (e) {
      return (e as Error).message;
    }
    return 'ошибки нет';
  }

  it('real seed files are valid', () => {
    const { species } = loadSeed(join(import.meta.dirname, '../prisma/seed-data'));
    expect(species.map((s) => s.id).sort()).toEqual(['cat', 'chicken', 'dog', 'horse']);
  });

  it('accepts a source with any single link', () => {
    const { sources } = loadSeed(dir);
    expect(sources.map((s) => [s.doi, s.url])).toEqual([
      [undefined, 'https://example.com/1'],
      ['10.0000/test-2', undefined],
    ]);
  });

  it('ignores an empty link when the source has another one', () => {
    expect(errorAfter('sources.json', (s) => (s[1].url = ''))).toBe('ошибки нет');
  });

  it.each([
    ['doi', '10.1000.10/123'],
    ['isbn', '978-0-00-000000-0'],
    ['isbn', '0-00-000000-X'],
  ])('accepts %s %s', (field, value) => {
    expect(errorAfter('sources.json', (s) => (s[1][field] = value))).toBe('ошибки нет');
  });

  it('reads a file saved with BOM', () => {
    const path = join(dir, 'sources.json');
    writeFileSync(path, '\uFEFF' + readFileSync(path, 'utf8'));
    expect(loadSeed(dir).sources).toHaveLength(2);
  });

  it.each<[string, string, (json: any) => void, string]>([
    [
      'a source without links',
      'sources.json',
      (s) => delete s[0].url,
      'sources.json: [test-source-1]: у источника нет ни одной ссылки: укажи doi, isbn или url',
    ],
    [
      'an empty link',
      'sources.json',
      (s) => (s[0].url = ''),
      'sources.json: [test-source-1]: у источника нет ни одной ссылки: укажи doi, isbn или url',
    ],
    [
      'a malformed link',
      'sources.json',
      (s) => (s[0].url = 'example'),
      'sources.json: [test-source-1].url: нужен адрес http(s)://...',
    ],
    [
      'a malformed ISBN',
      'sources.json',
      (s) => (s[0].isbn = '----------1'),
      'sources.json: [test-source-1].isbn: ISBN — 10 или 13 цифр, можно с дефисами',
    ],
    [
      'a rule without sources',
      'species/cat.json',
      (c) => (c.rules[0].sources = []),
      'species/cat.json: rules[rule-1].sources: у правила нет ни одного источника',
    ],
    [
      'a source link without a quote',
      'species/cat.json',
      (c) => (c.rules[0].sources[0].quote = ' '),
      'species/cat.json: rules[rule-1].sources[0].quote: пустая строка',
    ],
    [
      'a feature of another species',
      'species/cat.json',
      (c) => (c.rules[0].conditions[0].feature = 'dog-signal'),
      'вид «cat», правило «rule-1»: признака «dog-signal» нет в словаре вида, это признак вида «dog»',
    ],
    [
      'a curator code',
      'species/cat.json',
      (c) => (c.rules[0].code = 'cur-rule'),
      'species/cat.json: rules[cur-rule].code: префикс «cur-» зарезервирован за записями куратора',
    ],
    [
      'an unknown source',
      'species/cat.json',
      (c) => (c.rules[0].sources[0].source = 'nope'),
      'вид «cat», правило «rule-1»: источника «nope» нет в sources.json',
    ],
    [
      'a repeated code',
      'species/cat.json',
      (c) => (c.rules[1].code = 'rule-1'),
      'вид «cat»: правило «rule-1» встречается несколько раз',
    ],
  ])('rejects %s', (_name, file, change, message) => {
    expect(errorAfter(file, change)).toBe(`Seed-данные не прошли проверку, ошибок: 1\n- ${message}`);
  });

  it('explains broken JSON and reports all errors at once', () => {
    writeFileSync(join(dir, 'species/dog.json'), '{ "id": ');
    const message = errorAfter('sources.json', (s) => delete s[0].url);
    expect(message).toContain('ошибок: 2');
    expect(message).toContain('species/dog.json: не удалось прочитать JSON');
  });
});
