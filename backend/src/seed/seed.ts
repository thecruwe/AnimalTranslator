// Точка входа seed. В проде запускается при каждом старте контейнера, после миграций и до API
// (npm run start:prod), поэтому идемпотентна. Если seed падает, API не стартует.
import 'dotenv/config';
import { join } from 'node:path';
import { PrismaService } from '../shared/prisma/prisma.service.js';
import { loadSeed } from './load-seed.js';
import { runSeed } from './run-seed.js';

try {
  const data = loadSeed(join(import.meta.dirname, '../../prisma/seed-data'));
  const prisma = new PrismaService();
  try {
    await runSeed(prisma, data);
  } finally {
    await prisma.$disconnect();
  }
  const count = (key: 'features' | 'rules') => data.species.reduce((sum, s) => sum + s[key].length, 0);
  console.log(
    `Seed готов: видов ${data.species.length}, признаков ${count('features')}, ` +
      `источников ${data.sources.length}, правил ${count('rules')}.`,
  );
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
}
