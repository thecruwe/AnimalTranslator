import { readdirSync, readFileSync } from 'node:fs';
import { createServer, type AddressInfo } from 'node:net';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { Test, type TestingModule } from '@nestjs/testing';
import { AdaptationCommands, AdaptationQueries } from '../src/adaptation/index.js';
import { AppModule } from '../src/app.module.js';
import { InterpretationCommands, InterpretationQueries } from '../src/interpretation/index.js';
import { KnowledgeCommands, KnowledgeQueries } from '../src/knowledge/index.js';
import { PrismaService } from '../src/shared/prisma/prisma.service.js';

async function freePort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  await new Promise((resolve) => server.close(resolve));
  return port;
}

/** Миграции и сервисы контекстов на настоящем Postgres: PGlite в памяти, база каждый раз пустая. */
describe('Database (e2e)', () => {
  let db: PGlite;
  let server: PGLiteSocketServer;
  let moduleRef: TestingModule;
  let prisma: PrismaService;

  beforeAll(async () => {
    db = await PGlite.create();
    const migrations = join(import.meta.dirname, '../prisma/migrations');
    for (const entry of readdirSync(migrations, { withFileTypes: true })
      .filter((e) => e.isDirectory())
      .map((e) => e.name)
      .sort()) {
      await db.exec(readFileSync(join(migrations, entry, 'migration.sql'), 'utf8'));
    }
    const port = await freePort();
    server = new PGLiteSocketServer({ db, port, maxConnections: 10 });
    await server.start();
    process.env.DATABASE_URL = `postgresql://postgres:postgres@127.0.0.1:${port}/postgres`;

    moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    prisma = moduleRef.get(PrismaService);

    await prisma.species.create({ data: { id: 'cat', name: 'Кошка', latinName: 'Felis catus' } });
  }, 60_000);

  afterAll(async () => {
    await moduleRef?.close();
    await server?.stop();
    await db?.close();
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
