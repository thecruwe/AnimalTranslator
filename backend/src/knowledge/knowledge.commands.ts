import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import type { NewQuote, NewSource } from './source.schema.js';

/**
 * Изменение данных knowledge: только кураторские строки, seed-строки приложение не меняет.
 * tx везде обязателен: меняются две таблицы, и вызывающий в той же транзакции пишет событие в журнал (ADR 0007).
 */
@Injectable()
export class KnowledgeCommands {
  /** Добавляет источник с цитатой к действующему правилу. Возвращает, что добавлено и к чему. */
  async addCuratorSource(
    { ruleId, batchId, source, quote }: { ruleId: string; batchId: string; source: NewSource; quote: NewQuote },
    tx: Prisma.TransactionClient,
  ) {
    const rule = await tx.rule.findFirst({
      where: { id: ruleId, status: 'active' },
      include: { sources: { where: { status: 'active', source: { status: 'active' } }, include: { source: true } } },
    });
    if (!rule) throw new NotFoundException('Действующего правила с таким id нет');
    const duplicate = rule.sources.find((s) => sameSource(s.source, source));
    if (duplicate) {
      throw new ConflictException(`Правило уже ссылается на этот источник: ${duplicate.source.citation}`);
    }

    const curator = { origin: 'curator', batchId } as const;
    const { id: sourceId, code } = await tx.source.create({ data: { ...source, code: `cur-${batchId}`, ...curator } });
    await tx.ruleSource.create({ data: { ruleId, sourceId, ...quote, ...curator } });
    return { speciesId: rule.speciesId, ruleCode: rule.code, sourceCode: code };
  }

  /** Мягко откатывает одно действие куратора. Возвращает, какое правило затронуто. */
  async revokeBatch(batchId: string, tx: Prisma.TransactionClient) {
    const link = await tx.ruleSource.findFirst({
      where: { batchId, origin: 'curator' },
      include: { rule: true, source: true },
    });
    if (!link) throw new NotFoundException('Такой записи куратора нет');
    const revoked = await this.revoke([batchId], tx);
    // Считаем изменённые строки, а не смотрим на прочитанный статус: так и два одновременных отката дадут одно событие
    if (revoked === 0) throw new ConflictException('Эта запись куратора уже откачена');
    return {
      ruleId: link.ruleId,
      speciesId: link.rule.speciesId,
      ruleCode: link.rule.code,
      sourceCode: link.source.code,
      citation: link.source.citation,
    };
  }

  /** Мягко откатывает все кураторские записи вида, а без speciesId — всех видов. Возвращает их batchId. */
  async revokeAllCuratorSources(speciesId: string | undefined, tx: Prisma.TransactionClient) {
    const links = await tx.ruleSource.findMany({
      where: { origin: 'curator', status: 'active', rule: { speciesId } },
      orderBy: { createdAt: 'asc' },
    });
    const batchIds = links.map((l) => l.batchId).filter((id) => id !== null);
    await this.revoke(batchIds, tx);
    return batchIds;
  }

  private async revoke(batchIds: string[], tx: Prisma.TransactionClient) {
    const where = { batchId: { in: batchIds }, origin: 'curator', status: 'active' } as const;
    const data = { status: 'revoked', revokedAt: new Date() } as const;
    await tx.source.updateMany({ where, data });
    const { count } = await tx.ruleSource.updateMany({ where, data });
    return count;
  }
}

interface Links {
  doi?: string | null;
  isbn?: string | null;
  url?: string | null;
}

/** DOI источника, в том числе записанный ссылкой на doi.org. */
const doiOf = ({ doi, url }: Links) => doi ?? url?.match(/^https?:\/\/(?:dx\.)?doi\.org\/(.+)$/i)?.[1];

/** Тот же источник — совпал DOI, ISBN или URL без учёта регистра, дефисов в ISBN и косой черты в конце адреса. */
function sameSource(a: Links, b: Links): boolean {
  const same = (x: string | null | undefined, y: string | null | undefined, normalize: (v: string) => string) =>
    Boolean(x && y && normalize(x) === normalize(y));
  return (
    same(doiOf(a), doiOf(b), (v) => v.toLowerCase()) ||
    same(a.isbn, b.isbn, (v) => v.replaceAll('-', '')) ||
    same(a.url, b.url, (v) => v.toLowerCase().replace(/\/+$/, ''))
  );
}
