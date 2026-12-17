import type { Prisma } from '../../generated/prisma/client.js';

/**
 * Блокирует адаптацию видов до конца транзакции: вторая команда по тому же виду ждёт, пока закончится первая.
 * Блокировка строк этого не даёт: сброс не увидел бы строку, которую одновременный отзыв вставил, но ещё не закоммитил.
 * Вызывать первым запросом транзакции. Сырой SQL живёт здесь, потому что в контекстах он запрещён (ADR 0005).
 */
export async function lockSpecies(tx: Prisma.TransactionClient, speciesIds: string[]) {
  // Порядок всегда один: иначе две команды с несколькими видами могли бы ждать друг друга
  for (const id of [...speciesIds].sort()) {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${id}))`;
  }
}
