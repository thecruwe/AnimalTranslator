import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// Контекст работает только со своими таблицами (ADR 0005). Тест читает код контекстов как текст и ищет
// «имя чужой таблицы + метод Prisma», например rule.findMany( — что стоит перед именем, неважно.
// Это эвристика, её пределы записаны в ADR 0005.

const OWNERS: Record<string, string[]> = {
  knowledge: ['Species', 'Feature', 'Source', 'Rule', 'RuleCondition', 'RuleSource'],
  interpretation: ['InterpretationLog'],
  adaptation: ['Feedback', 'RuleAdjustment', 'AdaptationEvent'],
};

const METHODS = 'find(?:Many|First|Unique)|create|update|upsert|delete|count|aggregate|groupBy';
const RAW_SQL = /\$(?:query|execute)Raw/;

function findViolations(context: string, code: string): string[] {
  const foreign = Object.entries(OWNERS)
    .filter(([owner]) => owner !== context)
    .flatMap(([, models]) => models)
    .map((model) => model[0].toLowerCase() + model.slice(1)); // так Prisma называет делегаты: RuleSource → ruleSource
  // ['"]?\]? — запись tx['rule'], [?!]? — tx.rule?.findMany
  const call = new RegExp(`\\b(?:${foreign.join('|')})\\b['"]?\\]?\\s*[?!]?\\.\\s*(?:${METHODS})\\w*\\s*[(<]`, 'g');
  return [...(code.match(call) ?? []), ...(code.match(RAW_SQL) ?? [])];
}

describe('context boundaries', () => {
  const root = join(import.meta.dirname, '..');

  it('every model in schema.prisma has an owner context', () => {
    const schema = readFileSync(join(root, 'prisma/schema.prisma'), 'utf8');
    const models = [...schema.matchAll(/^model (\w+)/gm)].map((m) => m[1]);
    expect(models.sort()).toEqual(Object.values(OWNERS).flat().sort());
  });

  it.each(Object.keys(OWNERS))('%s uses only its own tables', (context) => {
    const dir = join(root, 'src', context);
    const files = readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts'));
    expect(files.length).toBeGreaterThan(0);
    const violations = files.flatMap((file) =>
      findViolations(context, readFileSync(join(dir, file), 'utf8')).map((v) => `${file}: ${v}`),
    );
    expect(violations).toEqual([]);
  });

  // Проверка самого теста: без неё опечатка в регулярке сделала бы его всегда зелёным
  it.each([
    'this.prisma.rule.findMany({})',
    'tx.rule.create({ data })',
    'tx.rule\n  .updateMany({ data })',
    'const { rule } = tx; await rule.findFirst()',
    "tx['rule'].delete({ where })",
    'tx.rule?.count()',
    'this.prisma.$queryRaw`SELECT 1`',
    'tx.$executeRawUnsafe(sql)',
  ])('catches in adaptation: %s', (code) => {
    expect(findViolations('adaptation', code)).toHaveLength(1);
  });

  it.each(['tx.feedback.create({ data })', 'tx.ruleAdjustment.upsert({})', 'species.find((s) => s.id === id)'])(
    'allows in adaptation: %s',
    (code) => {
      expect(findViolations('adaptation', code)).toEqual([]);
    },
  );
});
