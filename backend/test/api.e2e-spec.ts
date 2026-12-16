import { join } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { INTERPRETATION_EXAMPLE } from '../src/interpretation/interpretation.examples.js';
import { loadSeed } from '../src/seed/load-seed.js';
import { runSeed } from '../src/seed/run-seed.js';
import { setupApp } from '../src/setup-app.js';
import { PrismaService } from '../src/shared/prisma/prisma.service.js';
import { startTestDatabase } from './pglite.js';

/** API целиком: HTTP → сервисы → Postgres (PGlite) с настоящими seed-данными. */
describe('API (e2e)', () => {
  let stopDatabase: () => Promise<void>;
  let app: INestApplication<App>;

  beforeAll(async () => {
    stopDatabase = await startTestDatabase();
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication({ logger: false });
    setupApp(app);
    await app.init();
    await runSeed(app.get(PrismaService), loadSeed(join(import.meta.dirname, '../prisma/seed-data')));
  }, 60_000);

  afterAll(async () => {
    await app?.close();
    await stopDatabase?.();
  });

  const get = async (path: string, status = 200) =>
    (await request(app.getHttpServer()).get(`/api${path}`).expect(status)).body;
  const post = async (path: string, body: object, status = 201) =>
    (await request(app.getHttpServer()).post(`/api${path}`).send(body).expect(status)).body;
  const purr = { speciesId: 'cat', features: ['purring', 'human-contact'] };

  it('passes the «Как проверить» scenario of the assignment', async () => {
    // 1. Выбрать животное
    const species = await get('/species');
    expect(species.map((s: any) => [s.id, s.ruleCount > 0])).toEqual([
      ['cat', true],
      ['chicken', true],
      ['dog', true],
      ['horse', false],
    ]);
    const cat = await get('/species/cat');
    expect(cat.features.map((f: any) => f.code)).toEqual(expect.arrayContaining(purr.features));

    // 2. Ввести сигнал: трактовка, альтернативы, источник
    const vet = await post('/interpretations', { speciesId: 'cat', features: ['purring'], text: 'Сидим у ветеринара' });
    expect(vet).toMatchObject({
      outcome: 'interpreted',
      parsed: { signals: [{ code: 'purring' }], context: [{ code: 'at-vet' }] },
      interpretation: { ruleCode: 'purr-vet-stress', confidence: 0.6, evidenceLevel: 'B' },
      alternatives: [{ ruleCode: 'purr-contentment', confidence: 0.28 }],
    });
    for (const candidate of [vet.interpretation, ...vet.alternatives]) {
      expect(candidate.sources.length).toBeGreaterThan(0);
      for (const s of candidate.sources) {
        expect(s.quote && s.locator && (s.doi ?? s.isbn ?? s.url)).toBeTruthy();
      }
    }

    // 3. Недостаток данных: вид без данных и чужой сигнал
    expect(await post('/interpretations', { speciesId: 'horse', text: 'ржёт' })).toMatchObject({
      outcome: 'no_species_data',
      interpretation: null,
      alternatives: [],
    });
    const dog = await post('/interpretations', { speciesId: 'dog', features: ['purring'] });
    expect(dog).toMatchObject({ outcome: 'insufficient_data', interpretation: null });
    expect(dog.reasons[0]).toEqual({
      code: 'unknown_features',
      message: 'Этих признаков нет в словаре вида: purring.',
    });

    // 4. Адаптация: отзыв и источник куратора меняют результат, и видно, что именно его изменило
    const before = await post('/interpretations', purr);
    const { ruleId } = before.interpretation;
    expect(
      await post(`/interpretations/${before.id}/feedback`, { ruleId, verdict: 'doesnt_fit', reason: 'ушла' }),
    ).toMatchObject({ ruleId, before: 1, after: 0.94 });
    const added = await post('/curator/sources', {
      ruleId,
      source: {
        citation: 'Тестовый источник',
        authors: 'Тест',
        year: 2026,
        title: 'Тест',
        url: 'https://example.com/test',
        evidenceLevel: 'A',
        verification: 'verified',
      },
      quote: { quote: 'test', locator: 'с. 1', paraphraseRu: 'тест' },
    });
    const adapted = await post('/interpretations', purr);
    expect(adapted.interpretation).toMatchObject({
      confidence: 0.611, // (0.6 + 0.05) × 0.94
      evidenceLevel: 'A',
      breakdown: { baseWeight: 0.6, sourceBonus: 0.05, multiplier: 0.94, ceiling: 0.9 },
      adaptationEvents: [{ type: 'feedback_applied' }, { type: 'curator_added' }],
    });
    expect(await get('/adaptation/multipliers?speciesId=cat')).toMatchObject([
      { ruleId, multiplier: 0.94, feedbackCount: 1, rule: { code: 'purr-contentment' } },
    ]);
    expect(await get('/curator/sources')).toMatchObject([{ batchId: added.batchId, status: 'active' }]);

    // 5. Сброс: результат как до адаптации, журнал на месте, старый ответ объясним
    expect(await post('/adaptation/reset', { scope: 'species', speciesId: 'cat' }, 200)).toMatchObject({
      resetRules: 1,
      revokedSources: 1,
    });
    const afterReset = await post('/interpretations', purr);
    expect(afterReset.interpretation).toEqual(before.interpretation);
    expect(await get('/adaptation/multipliers')).toEqual([]);
    expect(await get('/curator/sources')).toMatchObject([{ batchId: added.batchId, status: 'revoked' }]);
    const journal = await get('/adaptation/events?speciesId=cat');
    expect(journal.map((e: any) => e.type)).toEqual(['reset_species', 'curator_added', 'feedback_applied']);
    expect(await get(`/interpretations/${adapted.id}`)).toEqual(adapted);
  });

  it('revokes one curator source by batchId', async () => {
    const { rules } = await get('/species/dog');
    const example = (await get('/docs-json')).paths['/api/curator/sources'].post.requestBody;
    const body = { ...example.content['application/json'].schema.example, ruleId: rules[0].id };
    const { batchId } = await post('/curator/sources', body);
    const path = `/curator/sources/${batchId}/revoke`;
    expect(await post(path, {}, 200)).toMatchObject({ batchId, ruleId: rules[0].id });
    expect(await post(path, {}, 409)).toEqual({
      statusCode: 409,
      message: 'Эта запись куратора уже откачена',
      details: [],
    });
    expect((await get('/species/dog')).rules).toEqual(rules);
  });

  describe('errors have one format', () => {
    const source = {
      citation: 'Тест',
      authors: 'Тест',
      year: 2026,
      title: 'Тест',
      evidenceLevel: 'A',
      verification: 'verified',
    };
    const quote = { quote: 'test', locator: 'с. 1', paraphraseRu: 'тест' };
    const noLink = 'source: у источника нет ни одной ссылки: укажи doi, isbn или url';

    it.each<[string, string, object, number, unknown]>([
      ['unknown species', '/interpretations', { speciesId: 'fox' }, 404, []],
      ['misspelled field', '/interpretations', { speciesId: 'cat', feature: [] }, 400, [expect.any(String)]],
      ['source without links', '/curator/sources', { ruleId: 'x', source, quote }, 400, [noLink]],
      ['source with empty links', '/curator/sources', { ruleId: 'x', source: { ...source, doi: '' }, quote }, 400, [noLink]],
      ['reset without scope', '/adaptation/reset', {}, 400, [expect.any(String)]],
      ['species reset without species', '/adaptation/reset', { scope: 'species' }, 400, [expect.any(String)]],
      ['feedback on a missing interpretation', '/interpretations/x/feedback', { ruleId: 'x', verdict: 'fits' }, 404, []],
    ])('%s', async (_name, path, body, statusCode, details) => {
      expect(await post(path, body, statusCode)).toEqual({ statusCode, message: expect.any(String), details });
    });

    it('hides the cause of an unexpected error', async () => {
      const spy = vi.spyOn(app.get(PrismaService).species, 'findMany').mockRejectedValue(new Error('секрет'));
      expect(await get('/species', 500)).toEqual({
        statusCode: 500,
        message: 'Внутренняя ошибка сервера',
        details: [],
      });
      spy.mockRejectedValue(Object.assign(new Error('нет связи'), { code: 'P1001' }));
      expect(await get('/species', 503)).toMatchObject({ statusCode: 503, details: [] });
      spy.mockRestore();
    });
  });

  describe('Swagger', () => {
    it('every endpoint has a summary and examples for the body and every response', async () => {
      const { paths } = await get('/docs-json');
      const missing: string[] = [];
      for (const [path, methods] of Object.entries<any>(paths)) {
        for (const [method, { summary, requestBody, responses }] of Object.entries<any>(methods)) {
          const name = `${method} ${path}`;
          if (!summary) missing.push(`${name}: summary`);
          if (requestBody && !requestBody.content['application/json'].schema.example) missing.push(`${name}: body`);
          for (const [status, response] of Object.entries<any>(responses)) {
            if (response.content?.['application/json']?.example === undefined) missing.push(`${name}: ${status}`);
          }
        }
      }
      expect(Object.keys(paths)).toContain('/api/interpretations/{id}/feedback');
      expect(missing).toEqual([]);
    });

    it('the interpretation example matches the real answer', async () => {
      const { species, input } = INTERPRETATION_EXAMPLE;
      const real = await post('/interpretations', { speciesId: species.id, ...input });
      // id в каждой базе свои, а источников в примере оставлено меньше: сравниваем всё остальное
      const comparable = ({ id: _id, createdAt: _createdAt, interpretation, alternatives, ...rest }: any) => ({
        ...rest,
        candidates: [interpretation, ...alternatives].map(({ ruleId: _ruleId, sources: _sources, ...c }) => c),
      });
      expect(comparable(real)).toEqual(comparable(INTERPRETATION_EXAMPLE));
    });
  });
});
