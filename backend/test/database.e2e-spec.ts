import { Test, type TestingModule } from '@nestjs/testing';
import { AdaptationCommands, AdaptationQueries } from '../src/adaptation/index.js';
import { AppModule } from '../src/app.module.js';
import { InterpretationCommands, InterpretationQueries } from '../src/interpretation/index.js';
import { KnowledgeCommands, KnowledgeQueries } from '../src/knowledge/index.js';
import { PrismaService } from '../src/shared/prisma/prisma.service.js';
import { startTestDatabase } from './pglite.js';

/** Миграции и сервисы контекстов на настоящем Postgres: PGlite в памяти, база каждый раз пустая. */
describe('Database (e2e)', () => {
  let stopDatabase: () => Promise<void>;
  let moduleRef: TestingModule;
  let prisma: PrismaService;

  beforeAll(async () => {
    stopDatabase = await startTestDatabase();
    moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    prisma = moduleRef.get(PrismaService);

    await prisma.species.create({ data: { id: 'cat', name: 'Кошка', latinName: 'Felis catus' } });
  }, 60_000);

  afterAll(async () => {
    await moduleRef?.close();
    await stopDatabase?.();
  });

  it('knowledge lists species', async () => {
    expect(await moduleRef.get(KnowledgeQueries).listSpecies()).toMatchObject([{ id: 'cat' }]);
  });

  it('interpretation saves and reads a log', async () => {
    const saved = await moduleRef.get(InterpretationCommands).saveLog({
      speciesId: 'cat',
      input: { features: [] },
      parsed: {},
      outcome: 'insufficient_data',
      result: {},
    });
    expect(await moduleRef.get(InterpretationQueries).findLog(saved.id)).toEqual(saved);
  });

  it('adaptation reads multipliers of one species only', async () => {
    await prisma.ruleAdjustment.createMany({
      data: [
        { ruleId: 'cat-rule', speciesId: 'cat', multiplier: 1.06 },
        { ruleId: 'dog-rule', speciesId: 'dog' },
      ],
    });
    expect(await moduleRef.get(AdaptationQueries).listAdjustments('cat')).toMatchObject([
      { ruleId: 'cat-rule', multiplier: 1.06 },
    ]);
  });

  it('a journal event cannot point to a missing feedback', async () => {
    await expect(
      moduleRef.get(AdaptationCommands).recordEvent({ type: 'feedback_applied', feedbackId: 'нет', reason: 'тест' }),
    ).rejects.toMatchObject({ code: 'P2003' });
  });

  describe('revoking a curator batch with a journal event', () => {
    const event = { type: 'curator_revoked', batchId: 'b1', reason: 'тест' } as const;
    const statuses = async () =>
      Object.fromEntries((await prisma.rule.findMany()).map((r) => [r.code, r.status]));

    beforeAll(async () => {
      const rule = { speciesId: 'cat', interpretation: 'тест', baseWeight: 0.5 };
      await prisma.rule.createMany({
        data: [
          { ...rule, code: 'seed-rule', origin: 'seed', batchId: 'b1' },
          { ...rule, code: 'cur-1', origin: 'curator', batchId: 'b1' },
          { ...rule, code: 'cur-2', origin: 'curator', batchId: 'b2' },
        ],
      });
    });

    it('changes nothing when the transaction fails', async () => {
      await expect(
        prisma.$transaction(async (tx) => {
          await moduleRef.get(KnowledgeCommands).revokeBatch('b1', tx);
          await moduleRef.get(AdaptationCommands).recordEvent(event, tx);
          throw new Error('сбой');
        }),
      ).rejects.toThrow('сбой');
      expect(await statuses()).toEqual({ 'seed-rule': 'active', 'cur-1': 'active', 'cur-2': 'active' });
      expect(await prisma.adaptationEvent.count()).toBe(0);
    });

    it('revokes only curator rows of that batch', async () => {
      await prisma.$transaction(async (tx) => {
        await moduleRef.get(KnowledgeCommands).revokeBatch('b1', tx);
        await moduleRef.get(AdaptationCommands).recordEvent(event, tx);
      });
      expect(await statuses()).toEqual({ 'seed-rule': 'active', 'cur-1': 'revoked', 'cur-2': 'active' });
      expect(await prisma.adaptationEvent.findMany()).toMatchObject([{ type: 'curator_revoked', batchId: 'b1' }]);
    });
  });
});
