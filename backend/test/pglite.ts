import { readdirSync, readFileSync } from 'node:fs';
import { createServer, type AddressInfo } from 'node:net';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';

async function freePort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  await new Promise((resolve) => server.close(resolve));
  return port;
}

/**
 * Пустая база в памяти со всеми миграциями. Записывает её адрес в DATABASE_URL,
 * поэтому PrismaService создавать после вызова. Возвращает функцию остановки.
 */
export async function startTestDatabase(): Promise<() => Promise<void>> {
  const db = await PGlite.create();
  const migrations = join(import.meta.dirname, '../prisma/migrations');
  const names = readdirSync(migrations, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort();
  for (const name of names) {
    await db.exec(readFileSync(join(migrations, name, 'migration.sql'), 'utf8'));
  }
  const port = await freePort();
  const server = new PGLiteSocketServer({ db, port, maxConnections: 10 });
  await server.start();
  process.env.DATABASE_URL = `postgresql://postgres:postgres@127.0.0.1:${port}/postgres`;
  return async () => {
    await server.stop();
    await db.close();
  };
}
