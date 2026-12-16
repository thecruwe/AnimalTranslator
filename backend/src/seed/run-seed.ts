import type { Prisma, PrismaClient } from '../generated/prisma/client.js';
import type { SeedData } from './seed.schema.js';

const ACTIVE = { status: 'active', revokedAt: null } as const;

/**
 * Приводит seed-строки в базе к содержимому файлов: upsert по натуральным ключам, убранное из файлов — revoked.
 * Кураторские строки не трогает. Всё в одной транзакции: при ошибке база остаётся прежней.
 */
export async function runSeed(prisma: PrismaClient, data: SeedData): Promise<void> {
  // Таймаут больше обычных 5 секунд: запросов много, а база в проде удалённая
  await prisma.$transaction((tx) => apply(tx, data), { timeout: 60_000, maxWait: 10_000 });
}

async function apply(tx: Prisma.TransactionClient, data: SeedData) {
  await assertNoSpeciesRemoved(tx, data);

  const featureIds: string[] = [];
  const ruleIds: string[] = [];
  const ruleSourceIds: string[] = [];
  const sourceIds = new Map<string, string>(); // код → id

  for (const { code, ...fields } of data.sources) {
    const existing = await tx.source.findUnique({ where: { code } });
    assertSeedRow(existing, `источник «${code}»`);
    // ?? null: поле, убранное из файла, должно очиститься и в базе (undefined Prisma пропускает)
    const row = {
      ...fields,
      doi: fields.doi ?? null,
      isbn: fields.isbn ?? null,
      url: fields.url ?? null,
      verificationNote: fields.verificationNote ?? null,
      ...ACTIVE,
    };
    const { id } = await tx.source.upsert({ where: { code }, create: { code, origin: 'seed', ...row }, update: row });
    sourceIds.set(code, id);
  }

  for (const { id: speciesId, name, latinName, features, rules } of data.species) {
    const species = { name, latinName };
    await tx.species.upsert({ where: { id: speciesId }, create: { id: speciesId, ...species }, update: species });

    const speciesFeatureIds = new Map<string, string>(); // код → id
    for (const { code, ...fields } of features) {
      const row = { ...fields, ...ACTIVE };
      const { id } = await tx.feature.upsert({
        where: { speciesId_code: { speciesId, code } },
        create: { speciesId, code, ...row },
        update: row,
      });
      speciesFeatureIds.set(code, id);
      featureIds.push(id);
    }

    for (const { code, interpretation, baseWeight, conditions, sources } of rules) {
      const where = { speciesId_code: { speciesId, code } };
      assertSeedRow(await tx.rule.findUnique({ where }), `правило «${code}» вида «${speciesId}»`);
      const row = { interpretation, baseWeight, ...ACTIVE };
      const { id: ruleId } = await tx.rule.upsert({
        where,
        create: { speciesId, code, origin: 'seed', ...row },
        update: row,
      });
      ruleIds.push(ruleId);

      // Условия — часть правила, поэтому набор заменяется целиком
      await tx.ruleCondition.deleteMany({ where: { ruleId } });
      await tx.ruleCondition.createMany({
        data: conditions.map((c) => ({ ruleId, featureId: speciesFeatureIds.get(c.feature)!, role: c.role })),
      });

      for (const { source, ...quote } of sources) {
        const sourceId = sourceIds.get(source)!;
        const link = { ruleId_sourceId: { ruleId, sourceId } };
        assertSeedRow(
          await tx.ruleSource.findUnique({ where: link }),
          `привязка источника «${source}» к правилу «${code}» вида «${speciesId}»`,
        );
        const { id } = await tx.ruleSource.upsert({
          where: link,
          create: { ruleId, sourceId, origin: 'seed', ...quote, ...ACTIVE },
          update: { ...quote, ...ACTIVE },
        });
        ruleSourceIds.push(id);
      }
    }
  }

  const revoked = { status: 'revoked', revokedAt: new Date() } as const;
  const gone = (ids: string[]) => ({ id: { notIn: ids }, status: 'active' as const });
  await tx.feature.updateMany({ where: gone(featureIds), data: revoked });
  await tx.source.updateMany({ where: { ...gone([...sourceIds.values()]), origin: 'seed' }, data: revoked });
  await tx.rule.updateMany({ where: { ...gone(ruleIds), origin: 'seed' }, data: revoked });
  await tx.ruleSource.updateMany({ where: { ...gone(ruleSourceIds), origin: 'seed' }, data: revoked });
}

/** Набор видов фиксированный, статуса у вида нет: пропавший вид — скорее опечатка в id, чем намеренное удаление. */
async function assertNoSpeciesRemoved(tx: Prisma.TransactionClient, data: SeedData) {
  const missing = await tx.species.findMany({
    where: { id: { notIn: data.species.map((s) => s.id) } },
    orderBy: { id: 'asc' },
  });
  if (missing.length > 0) {
    const list = missing.map((s) => `«${s.id}» (${s.name})`).join(', ');
    throw new Error(`В базе есть виды, которых нет в seed-файлах: ${list}. Верни файл вида или проверь его id.`);
  }
}

function assertSeedRow(row: { origin: string } | null, what: string) {
  if (row && row.origin !== 'seed') {
    throw new Error(`Seed не может записать ${what}: такая запись уже добавлена куратором`);
  }
}
