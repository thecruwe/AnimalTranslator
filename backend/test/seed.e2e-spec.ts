import { join } from 'node:path';
import { loadSeed } from '../src/seed/load-seed.js';
import { runSeed } from '../src/seed/run-seed.js';
import type { SeedData } from '../src/seed/seed.schema.js';
import { PrismaService } from '../src/shared/prisma/prisma.service.js';
import { startTestDatabase } from './pglite.js';

/** Seed на настоящем Postgres с вымышленными данными из test/fixtures. */
describe('Seed (e2e)', () => {
  let stopDatabase: () => Promise<void>;
  let prisma: PrismaService;
  let data: SeedData;

  beforeEach(async () => {
    stopDatabase = await startTestDatabase();
    prisma = new PrismaService();
    data = loadSeed(join(import.meta.dirname, 'fixtures/seed-data'));
    await runSeed(prisma, data);
  }, 60_000);

  afterEach(async () => {
    await prisma?.$disconnect();
    await stopDatabase?.();
  });

  /** Всё содержимое таблиц knowledge, включая id и даты. */
  const snapshot = async () => ({
    species: await prisma.species.findMany({ orderBy: { id: 'asc' } }),
    features: await prisma.feature.findMany({ orderBy: { id: 'asc' } }),
    sources: await prisma.source.findMany({ orderBy: { id: 'asc' } }),
    rules: await prisma.rule.findMany({ orderBy: { id: 'asc' } }),
    conditions: await prisma.ruleCondition.findMany({ orderBy: [{ ruleId: 'asc' }, { featureId: 'asc' }] }),
    ruleSources: await prisma.ruleSource.findMany({ orderBy: { id: 'asc' } }),
  });
  const catRule = (code: string) =>
    prisma.rule.findUniqueOrThrow({
      where: { speciesId_code: { speciesId: 'cat', code } },
      include: { conditions: { include: { feature: true } }, sources: true },
    });

  it('second run changes nothing', async () => {
    const before = await snapshot();
    expect(Object.values(before).map((rows) => rows.length)).toEqual([2, 3, 2, 3, 4, 4]);
    await runSeed(prisma, data);
    expect(await snapshot()).toEqual(before);
  });

  it('revokes removed rows, keeps them in the database and restores them when they come back', async () => {
    const full = structuredClone(data);
    const [cat] = data.species;
    data.sources = data.sources.filter((s) => s.code !== 'test-source-2');
    cat.features = cat.features.filter((f) => f.code !== 'cat-context');
    cat.rules = cat.rules.filter((r) => r.code === 'rule-1');
    cat.rules[0].conditions = cat.rules[0].conditions.filter((c) => c.feature !== 'cat-context');
    cat.rules[0].sources = cat.rules[0].sources.filter((s) => s.source !== 'test-source-2');
    await runSeed(prisma, data);

    const { features, sources, rules, ruleSources } = await snapshot();
    const revoked = (rows: { status: string; revokedAt: Date | null }[]) =>
      rows.filter((r) => r.status === 'revoked' && r.revokedAt);
    expect(revoked(features)).toMatchObject([{ code: 'cat-context' }]);
    expect(revoked(sources)).toMatchObject([{ code: 'test-source-2' }]);
    expect(revoked(rules)).toMatchObject([{ code: 'rule-2', speciesId: 'cat' }]);
    expect(revoked(ruleSources)).toHaveLength(2); // rule-1 ↔ test-source-2 и привязка убранного rule-2
    expect([features, sources, rules, ruleSources].map((r) => r.length)).toEqual([3, 2, 3, 4]);

    await runSeed(prisma, full);
    const restored = await snapshot();
    expect([restored.features, restored.sources, restored.rules, restored.ruleSources].flatMap(revoked)).toEqual([]);
  });

  it('updates rows in place and replaces rule conditions', async () => {
    const before = await catRule('rule-1');
    const [cat] = data.species;
    cat.rules[0].interpretation = 'Новый текст';
    cat.rules[0].conditions = [{ feature: 'cat-context', role: 'required' }];
    await runSeed(prisma, data);

    const after = await catRule('rule-1');
    expect(after).toMatchObject({ id: before.id, interpretation: 'Новый текст' });
    expect(after.conditions.map((c) => [c.feature.code, c.role])).toEqual([['cat-context', 'required']]);
  });

  it('clears an optional field removed from the file', async () => {
    delete data.sources[0].verificationNote;
    await runSeed(prisma, data);
    const source = await prisma.source.findUniqueOrThrow({ where: { code: 'test-source-1' } });
    expect(source.verificationNote).toBeNull();
  });

  it('does not touch curator rows', async () => {
    const { id: ruleId } = await catRule('rule-1');
    const curator = { origin: 'curator', batchId: 'b1' } as const;
    const { code: _code, ...source } = data.sources[0];
    const { id: sourceId } = await prisma.source.create({ data: { ...source, code: 'cur-1', ...curator } });
    await prisma.rule.create({
      data: { speciesId: 'cat', code: 'cur-1', interpretation: 'тест', baseWeight: 0.5, ...curator },
    });
    await prisma.ruleSource.create({
      data: { ruleId, sourceId, quote: 'q', locator: 'l', paraphraseRu: 'п', ...curator },
    });
    const before = await snapshot();
    await runSeed(prisma, data);
    expect(await snapshot()).toEqual(before);
  });

  it('fails without partial changes when a species is missing from the files', async () => {
    const before = await snapshot();
    data.species.find((s) => s.id === 'dog')!.id = 'dgo';
    await expect(runSeed(prisma, data)).rejects.toThrow(
      'В базе есть виды, которых нет в seed-файлах: «dog» (Тестовая собака). Верни файл вида или проверь его id.',
    );
    expect(await snapshot()).toEqual(before);
  });

  it('fails without partial changes when a curator row has the same code', async () => {
    await prisma.rule.update({
      where: { speciesId_code: { speciesId: 'cat', code: 'rule-2' } },
      data: { origin: 'curator' },
    });
    const before = await snapshot();
    data.species[0].name = 'Не должно сохраниться';
    await expect(runSeed(prisma, data)).rejects.toThrow(
      'Seed не может записать правило «rule-2» вида «cat»: такая запись уже добавлена куратором',
    );
    expect(await snapshot()).toEqual(before);
  });
});
