import { join } from 'node:path';
import { Test, type TestingModule } from '@nestjs/testing';
import { AdaptationCommands, AdaptationQueries } from '../src/adaptation/index.js';
import { AppModule } from '../src/app.module.js';
import { InterpretationCommands, InterpretationQueries } from '../src/interpretation/index.js';
import { KnowledgeCommands, type NewQuote, type NewSource } from '../src/knowledge/index.js';
import { loadSeed } from '../src/seed/load-seed.js';
import { runSeed } from '../src/seed/run-seed.js';
import { PARAMS } from '../src/shared/params.js';
import { PrismaService } from '../src/shared/prisma/prisma.service.js';
import { startTestDatabase } from './pglite.js';

// Вымышленный источник: существует только внутри теста
const SOURCE: NewSource = {
  citation: 'Тестовый источник, 2026',
  authors: 'Тест',
  year: 2026,
  title: 'Тестовый источник',
  doi: '10.0000/test-curator',
  evidenceLevel: 'A',
  verification: 'verified',
};
const QUOTE: NewQuote = { quote: 'test quote', locator: 'с. 1', paraphraseRu: 'тест' };
const PURR = ['purring', 'human-contact'];

/** Адаптация на настоящем Postgres (PGlite) с настоящими seed-данными. */
describe('Adaptation (e2e)', () => {
  let stopDatabase: () => Promise<void>;
  let moduleRef: TestingModule;
  let prisma: PrismaService;
  let commands: AdaptationCommands;
  let interpretations: InterpretationCommands;

  beforeEach(async () => {
    stopDatabase = await startTestDatabase();
    moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    prisma = moduleRef.get(PrismaService);
    commands = moduleRef.get(AdaptationCommands);
    interpretations = moduleRef.get(InterpretationCommands);
    await runSeed(prisma, loadSeed(join(import.meta.dirname, '../prisma/seed-data')));
  }, 60_000);

  afterEach(async () => {
    vi.restoreAllMocks();
    await moduleRef?.close();
    await stopDatabase?.();
  });

  const best = async (speciesId: string, features: string[]) => {
    const { id, interpretation } = await interpretations.interpret(speciesId, { features });
    return { id, ...interpretation! };
  };
  const feedback = async (speciesId: string, features: string[], verdict: 'fits' | 'doesnt_fit') => {
    const { id, ruleId } = await best(speciesId, features);
    return interpretations.giveFeedback(id, { ruleId, verdict });
  };
  const ruleId = async (speciesId: string, code: string) =>
    (await prisma.rule.findUniqueOrThrow({ where: { speciesId_code: { speciesId, code } } })).id;
  const addSource = async (speciesId: string, code: string, source: Partial<NewSource> = {}) =>
    commands.addCuratorSource({
      ruleId: await ruleId(speciesId, code),
      source: { ...SOURCE, ...source },
      quote: QUOTE,
    });
  const eventTypes = async () =>
    (await prisma.adaptationEvent.findMany({ orderBy: { seq: 'asc' } })).map((e) => e.type);

  /** Всё, что сброс мог бы изменить. */
  const snapshot = async () => ({
    adjustments: await prisma.ruleAdjustment.findMany({ orderBy: { ruleId: 'asc' } }),
    events: await prisma.adaptationEvent.findMany({ orderBy: { seq: 'asc' } }),
    feedback: await prisma.feedback.findMany({ orderBy: { id: 'asc' } }),
    sources: await prisma.source.findMany({ orderBy: { id: 'asc' } }),
    ruleSources: await prisma.ruleSource.findMany({ orderBy: { id: 'asc' } }),
    rules: await prisma.rule.findMany({ orderBy: { id: 'asc' } }),
  });

  describe('feedback', () => {
    it('changes the confidence, and the explanation shows the event that did it', async () => {
      const before = await best('cat', PURR);
      expect(before).toMatchObject({ confidence: 0.6, adaptationEvents: [] });
      const { eventId } = await interpretations.giveFeedback(before.id, {
        ruleId: before.ruleId,
        verdict: 'doesnt_fit',
        reason: 'кошка ушла',
      });
      const after = await best('cat', PURR);
      expect(after).toMatchObject({
        confidence: 0.564,
        breakdown: { multiplier: 0.94 },
        adaptationEvents: [
          {
            id: eventId,
            type: 'feedback_applied',
            before: { multiplier: 1 },
            after: { multiplier: 0.94 },
            reason: 'Отзыв «не подошла»: кошка ушла',
          },
        ],
      });
    });

    it('100 identical answers stay within the limits and keep the evidence level', async () => {
      const start = await best('cat', PURR);
      for (let i = 0; i < 100; i++) await feedback('cat', PURR, 'fits');
      const after = await best('cat', PURR);
      expect(after.breakdown.multiplier).toBeLessThanOrEqual(PARAMS.multiplier.max);
      expect(after.evidenceLevel).toBe(start.evidenceLevel);
      expect(after).toMatchObject({ confidence: PARAMS.confidenceCeiling.B, breakdown: { capped: true } });
      expect(after.adaptationEvents).toHaveLength(100);
    }, 60_000);

    it('parallel answers are all counted', async () => {
      const answers = [];
      for (let i = 0; i < 5; i++) answers.push(await best('cat', PURR));
      await Promise.all(
        answers.map(({ id, ruleId }) => interpretations.giveFeedback(id, { ruleId, verdict: 'fits' })),
      );
      const [adjustment] = await prisma.ruleAdjustment.findMany();
      expect(adjustment.feedbackCount).toBe(5);
      expect(adjustment.multiplier).toBeCloseTo(1.3 - 0.3 * 0.8 ** 5);
    });

    it('counts once per rule of an interpretation, even when sent in parallel', async () => {
      const { id, interpretation, alternatives } = await interpretations.interpret('cat', {
        features: ['purring', 'at-vet'],
      });
      const { ruleId } = interpretation!;
      const answers = await Promise.allSettled(
        Array.from({ length: 5 }, () => interpretations.giveFeedback(id, { ruleId, verdict: 'doesnt_fit' })),
      );
      expect(answers.filter((a) => a.status === 'fulfilled')).toHaveLength(1);
      expect(answers.find((a) => a.status === 'rejected')?.reason).toMatchObject({ status: 409 });
      expect(await prisma.ruleAdjustment.findMany()).toMatchObject([{ ruleId, multiplier: 0.94, feedbackCount: 1 }]);
      expect(await eventTypes()).toEqual(['feedback_applied']);

      // Другое правило той же трактовки оценить можно
      await interpretations.giveFeedback(id, { ruleId: alternatives[0].ruleId, verdict: 'fits' });
      expect((await moduleRef.get(InterpretationQueries).getInterpretation(id)).feedback).toMatchObject([
        { ruleId, verdict: 'doesnt_fit', before: 1, after: 0.94 },
        { ruleId: alternatives[0].ruleId, verdict: 'fits', before: 1, after: 1.06 },
      ]);
    });

    it('a repeat is rejected by the database and changes nothing', async () => {
      const { id, ruleId } = await best('cat', PURR);
      await interpretations.giveFeedback(id, { ruleId, verdict: 'fits' });
      const before = await snapshot();
      await expect(interpretations.giveFeedback(id, { ruleId, verdict: 'fits' })).rejects.toMatchObject({ status: 409 });
      expect(await snapshot()).toEqual(before);
      const { id: _id, ...row } = before.feedback[0];
      await expect(prisma.feedback.create({ data: row })).rejects.toMatchObject({ code: 'P2002' });
    });

    it('is rejected for a rule that was not in the interpretation', async () => {
      const { id } = await best('cat', PURR);
      const dogRule = await ruleId('dog', 'growl-play');
      await expect(interpretations.giveFeedback(id, { ruleId: dogRule, verdict: 'fits' })).rejects.toThrow(
        'Этого правила не было в трактовке',
      );
      expect(await eventTypes()).toEqual([]);
    });
  });

  describe('curator', () => {
    it('a verified source raises the confidence, and revoking it brings the old value back', async () => {
      const before = await best('cat', PURR);
      expect(before.confidence).toBe(0.6);
      const rulesBefore = (await snapshot()).rules;
      const { batchId, sourceCode } = await addSource('cat', 'purr-contentment');
      const after = await best('cat', PURR);
      expect(after).toMatchObject({
        evidenceLevel: 'A',
        confidence: 0.65,
        breakdown: { baseWeight: 0.6, sourceBonus: 0.05, bonusSources: [sourceCode], ceiling: 0.9 },
      });
      expect(after.sources.at(-1)).toMatchObject({ citation: SOURCE.citation, origin: 'curator', quote: 'test quote' });
      expect(after.adaptationEvents).toMatchObject([{ type: 'curator_added' }]);
      expect((await snapshot()).rules).toEqual(rulesBefore);

      await commands.revokeCuratorSource(batchId);
      const reverted = await best('cat', PURR);
      expect(reverted).toMatchObject({ confidence: before.confidence, evidenceLevel: 'B' });
      expect(reverted.breakdown).toEqual(before.breakdown);
      const source = await prisma.source.findFirstOrThrow({ where: { batchId } });
      expect(source).toMatchObject({ status: 'revoked', origin: 'curator', code: `cur-${batchId}` });
      expect(await eventTypes()).toEqual(['curator_added', 'curator_revoked']);
    });

    it('an unverified source is shown but changes nothing in the confidence', async () => {
      const before = await best('cat', PURR);
      await addSource('cat', 'purr-contentment', { verification: 'unverified' });
      const after = await best('cat', PURR);
      expect(after.breakdown).toEqual(before.breakdown);
      expect(after.sources).toHaveLength(before.sources.length + 1);
    });

    it('raises the confidence of a rule that had reached its ceiling', async () => {
      for (let i = 0; i < 10; i++) await feedback('cat', PURR, 'fits');
      expect((await best('cat', PURR)).confidence).toBe(0.7);
      await addSource('cat', 'purr-contentment');
      expect((await best('cat', PURR)).confidence).toBeGreaterThan(0.7);
    });

    it('cannot add a source to a missing or revoked rule', async () => {
      const add = (id: string) => commands.addCuratorSource({ ruleId: id, source: SOURCE, quote: QUOTE });
      await expect(add('нет')).rejects.toThrow('Действующего правила с таким id нет');
      const id = await ruleId('cat', 'purr-pain');
      await prisma.rule.update({ where: { id }, data: { status: 'revoked' } });
      await expect(add(id)).rejects.toThrow('Действующего правила с таким id нет');
      expect(await eventTypes()).toEqual([]);
    });

    it.each([
      { doi: '10.4142/JVS.2020.21.e18' }, // tavernier-2020, уже привязан к правилу
      { doi: undefined, url: 'https://doi.org/10.4142/jvs.2020.21.e18' },
    ])('cannot gain from adding the same article again: %j', async (links) => {
      await expect(addSource('cat', 'purr-contentment', links)).rejects.toThrow(
        'Правило уже ссылается на этот источник',
      );
    });

    it('cannot add the same source twice, even in parallel', async () => {
      const answers = await Promise.allSettled([1, 2, 3].map(() => addSource('cat', 'purr-contentment')));
      expect(answers.filter((a) => a.status === 'fulfilled')).toHaveLength(1);
      expect(answers.find((a) => a.status === 'rejected')?.reason).toMatchObject({ status: 409 });
      expect(await eventTypes()).toEqual(['curator_added']);
    });

    it('cannot revoke a batch twice or a batch that does not exist', async () => {
      const { batchId } = await addSource('cat', 'purr-contentment');
      await commands.revokeCuratorSource(batchId);
      await expect(commands.revokeCuratorSource(batchId)).rejects.toThrow('уже откачена');
      await expect(commands.revokeCuratorSource('нет')).rejects.toThrow('Такой записи куратора нет');
      expect(await eventTypes()).toEqual(['curator_added', 'curator_revoked']);
    });

    it('a failed journal write leaves no source behind', async () => {
      const before = await snapshot();
      vi.spyOn(commands, 'recordEvent').mockRejectedValue(new Error('сбой'));
      await expect(addSource('cat', 'purr-contentment')).rejects.toThrow('сбой');
      expect(await snapshot()).toEqual(before);
    });
  });

  // PGlite держит одно соединение и выполняет транзакции по очереди, поэтому саму гонку здесь не воспроизвести.
  // Проверяем, что каждая команда дошла до записи в журнал с блокировкой нужных видов
  it('every command holds the lock of its species', async () => {
    const answer = await best('cat', PURR);
    const held: number[][] = [];
    const original = commands.recordEvent.bind(commands);
    vi.spyOn(commands, 'recordEvent').mockImplementation((async (...[event, tx]: Parameters<typeof commands.recordEvent>) => {
      const locks = await tx!.$queryRaw<{ key: number }[]>`
        SELECT objid::int8::bit(32)::int AS key FROM pg_locks WHERE locktype = 'advisory' ORDER BY key`;
      held.push(locks.map((l) => l.key));
      return original(event, tx);
    }) as unknown as typeof commands.recordEvent);

    await interpretations.giveFeedback(answer.id, { ruleId: answer.ruleId, verdict: 'fits' });
    const { batchId } = await addSource('cat', 'purr-contentment');
    await commands.revokeCuratorSource(batchId);
    await commands.reset('cat');
    await commands.reset();

    const keys = await prisma.$queryRaw<{ id: string; key: number }[]>`SELECT id, hashtext(id) AS key FROM "Species" ORDER BY key`;
    const cat = keys.filter((k) => k.id === 'cat').map((k) => k.key);
    expect(held).toEqual([cat, cat, cat, cat, keys.map((k) => k.key)]);
  });

  describe('reset', () => {
    const adaptBoth = async () => {
      await feedback('cat', PURR, 'fits');
      await feedback('dog', ['growling', 'playing'], 'doesnt_fit');
      await addSource('cat', 'purr-contentment');
      await addSource('dog', 'growl-play');
    };
    const multipliers = async () =>
      Object.fromEntries((await prisma.ruleAdjustment.findMany()).map((a) => [a.speciesId, a.multiplier]));
    const curatorStatuses = async () => {
      const links = await prisma.ruleSource.findMany({
        where: { origin: 'curator' },
        include: { rule: true, source: true },
      });
      return Object.fromEntries(links.map((l) => [l.rule.speciesId, [l.status, l.source.status]]));
    };

    it('of one species rolls back both channels and does not touch the other species', async () => {
      await adaptBoth();
      const { events: journal } = await snapshot();
      const dogBefore = await best('dog', ['growling', 'playing']);

      expect(await commands.reset('cat')).toMatchObject({ resetRules: 1, revokedSources: 1 });

      expect(await multipliers()).toEqual({ cat: 1, dog: 0.94 });
      expect(await curatorStatuses()).toEqual({ cat: ['revoked', 'revoked'], dog: ['active', 'active'] });
      expect(await best('cat', PURR)).toMatchObject({ confidence: 0.6, evidenceLevel: 'B', adaptationEvents: [] });
      expect(await best('dog', ['growling', 'playing'])).toEqual({ ...dogBefore, id: expect.any(String) });

      const { events } = await snapshot();
      expect(events.slice(0, -1)).toEqual(journal); // журнал сохранён, сброс дописан
      expect(events.at(-1)).toMatchObject({ type: 'reset_species', speciesId: 'cat' });
    });

    it('of everything: earlier events no longer count for any species, seed rows stay', async () => {
      const seedRows = async () => {
        const { rules, sources, ruleSources } = await snapshot();
        return [rules, sources, ruleSources].map((rows) =>
          rows.filter((r: { origin: string }) => r.origin === 'seed'),
        );
      };
      const before = await seedRows();
      await adaptBoth();
      await commands.reset();

      expect(await multipliers()).toEqual({ cat: 1, dog: 1 });
      expect(await curatorStatuses()).toEqual({ cat: ['revoked', 'revoked'], dog: ['revoked', 'revoked'] });
      expect(await seedRows()).toEqual(before);
      for (const id of ['cat', 'dog', 'chicken']) {
        const adaptations = await moduleRef.get(AdaptationQueries).getRuleAdaptations(id);
        expect([...adaptations.values()].flatMap((a) => a.events)).toEqual([]);
      }
      expect(await eventTypes()).toHaveLength(5);

      // Новый отзыв после сброса считается снова, и только он
      await feedback('cat', PURR, 'fits');
      expect((await best('cat', PURR)).adaptationEvents).toHaveLength(1);
    });

    it.each(['curator sources', 'journal'])('changes nothing when it fails at: %s', async (step) => {
      await adaptBoth();
      const before = await snapshot();

      // Шаг сначала выполняется по-настоящему, потом падает: в транзакции уже есть что откатывать
      if (step === 'journal') {
        const original = commands.recordEvent.bind(commands);
        vi.spyOn(commands, 'recordEvent').mockImplementation((async (...[event, tx]: Parameters<typeof commands.recordEvent>) => {
          await original(event, tx);
          throw new Error('сбой');
        }) as unknown as typeof commands.recordEvent);
      } else {
        const knowledge = moduleRef.get(KnowledgeCommands);
        const original = knowledge.revokeAllCuratorSources.bind(knowledge);
        vi.spyOn(knowledge, 'revokeAllCuratorSources').mockImplementation(async (speciesId, tx) => {
          await original(speciesId, tx);
          throw new Error('сбой');
        });
      }
      await expect(commands.reset()).rejects.toThrow('сбой');
      expect(await snapshot()).toEqual(before);
      await expect(commands.reset('cat')).rejects.toThrow('сбой');
      expect(await snapshot()).toEqual(before);

      // Без сбоя тот же сброс проходит: тест падал не по другой причине
      vi.restoreAllMocks();
      await commands.reset();
      expect(await multipliers()).toEqual({ cat: 1, dog: 1 });
    });

    it('of an unknown species is an error, not a full reset', async () => {
      await adaptBoth();
      const before = await snapshot();
      await expect(commands.reset('нет')).rejects.toThrow('Вида «нет» нет в базе');
      expect(await snapshot()).toEqual(before);
    });
  });

  it('an old interpretation stays explainable after a revoke and a reset', async () => {
    await feedback('cat', PURR, 'fits');
    const { batchId } = await addSource('cat', 'purr-contentment');
    const old = await interpretations.interpret('cat', { features: PURR });
    expect(old.interpretation).toMatchObject({ evidenceLevel: 'A', breakdown: { multiplier: 1.06 } });

    await commands.revokeCuratorSource(batchId);
    await commands.reset();

    const stored = await moduleRef.get(InterpretationQueries).getInterpretation(old.id);
    expect(stored).toEqual(old);
    expect(stored.interpretation!.sources.map((s) => s.citation)).toContain(SOURCE.citation);
    expect(stored.interpretation!.adaptationEvents.map((e) => e.type)).toEqual(['feedback_applied', 'curator_added']);
    expect(stored.params).toEqual(PARAMS);
  });
});
