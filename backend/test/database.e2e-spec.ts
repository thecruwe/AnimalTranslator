import { Test, type TestingModule } from '@nestjs/testing';
import { AdaptationCommands, AdaptationQueries } from '../src/adaptation/index.js';
import { AppModule } from '../src/app.module.js';
import { KnowledgeQueries } from '../src/knowledge/index.js';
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
});
