import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';

/** Изменение данных knowledge. */
@Injectable()
export class KnowledgeCommands {
  /**
   * Мягко откатывает всё, что куратор добавил одним действием. Seed-строки не трогает.
   * tx обязателен: меняются три таблицы, и вызывающий в той же транзакции пишет событие в журнал (ADR 0007).
   */
  async revokeBatch(batchId: string, tx: Prisma.TransactionClient) {
    const where = { batchId, origin: 'curator', status: 'active' } as const;
    const data = { status: 'revoked', revokedAt: new Date() } as const;
    await tx.source.updateMany({ where, data });
    await tx.rule.updateMany({ where, data });
    await tx.ruleSource.updateMany({ where, data });
  }
}
