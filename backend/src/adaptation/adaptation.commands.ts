import { randomUUID } from 'node:crypto';
import { ConflictException, Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { KnowledgeCommands, KnowledgeQueries, type NewQuote, type NewSource } from '../knowledge/index.js';
import { PrismaService } from '../shared/prisma/prisma.service.js';
import { nextMultiplier, type Verdict } from './multiplier.js';

type NewEvent = Omit<Prisma.AdaptationEventUncheckedCreateInput, 'id' | 'seq' | 'createdAt'>;

export interface NewFeedback {
  interpretationId: string;
  ruleId: string;
  speciesId: string;
  verdict: Verdict;
  reason?: string;
}

const VERDICT_TEXT = { fits: 'Отзыв «подошла»', doesnt_fit: 'Отзыв «не подошла»' } as const;

/** Изменение данных adaptation. Каждый сценарий — одна транзакция вместе с событием журнала (ADR 0007). */
@Injectable()
export class AdaptationCommands {
  constructor(
    private readonly prisma: PrismaService,
    private readonly knowledge: KnowledgeCommands,
    private readonly knowledgeQueries: KnowledgeQueries,
  ) {}

  /** Дописывает событие в журнал. Менять и удалять события нельзя. */
  recordEvent(event: NewEvent, tx: Prisma.TransactionClient = this.prisma) {
    return tx.adaptationEvent.create({ data: event });
  }

  /** Отзыв меняет только множитель правила и только в границах из PARAMS. На правило в одной трактовке — один отзыв. */
  applyFeedback({ interpretationId, ruleId, speciesId, verdict, reason }: NewFeedback) {
    return this.prisma.$transaction(async (tx) => {
      // Запись первой блокирует строку: одновременный отзыв подождёт и посчитает множитель от нового значения
      const { multiplier: before } = await tx.ruleAdjustment.upsert({
        where: { ruleId },
        create: { ruleId, speciesId, feedbackCount: 1 },
        update: { feedbackCount: { increment: 1 } },
      });
      // Под той же блокировкой: из двух одновременных отзывов на одну трактовку пройдёт только первый
      if (await tx.feedback.findFirst({ where: { interpretationId, ruleId } })) {
        throw new ConflictException('Отзыв на эту трактовку уже есть, второй раз он не учитывается');
      }
      const after = nextMultiplier(before, verdict);
      await tx.ruleAdjustment.update({ where: { ruleId }, data: { multiplier: after } });
      const feedback = await tx.feedback.create({
        data: { interpretationId, ruleId, speciesId, verdict, reason, appliedDelta: after - before },
      });
      const event = await this.recordEvent(
        {
          type: 'feedback_applied',
          speciesId,
          ruleId,
          feedbackId: feedback.id,
          before: { multiplier: before },
          after: { multiplier: after },
          reason: reason ? `${VERDICT_TEXT[verdict]}: ${reason}` : VERDICT_TEXT[verdict],
        },
        tx,
      );
      return { feedbackId: feedback.id, eventId: event.id, ruleId, verdict, before, after };
    });
  }

  /** Куратор добавляет новый источник с цитатой к существующему правилу (ADR 0008). */
  addCuratorSource({ ruleId, source, quote }: { ruleId: string; source: NewSource; quote: NewQuote }) {
    return this.prisma.$transaction(async (tx) => {
      const batchId = randomUUID();
      const added = await this.knowledge.addCuratorSource({ ruleId, batchId, source, quote }, tx);
      const event = await this.recordEvent(
        {
          type: 'curator_added',
          speciesId: added.speciesId,
          ruleId,
          batchId,
          after: {
            sourceCode: added.sourceCode,
            evidenceLevel: source.evidenceLevel,
            verification: source.verification,
          },
          reason: `Куратор добавил источник: ${source.citation}`,
        },
        tx,
      );
      return { batchId, eventId: event.id, ruleId, sourceCode: added.sourceCode };
    });
  }

  /** Откат одного действия куратора. */
  revokeCuratorSource(batchId: string) {
    return this.prisma.$transaction(async (tx) => {
      const { ruleId, speciesId, sourceCode, citation } = await this.knowledge.revokeBatch(batchId, tx);
      const event = await this.recordEvent(
        {
          type: 'curator_revoked',
          speciesId,
          ruleId,
          batchId,
          before: { sourceCode },
          reason: `Куратор откатил источник: ${citation}`,
        },
        tx,
      );
      return { batchId, eventId: event.id, ruleId, sourceCode };
    });
  }

  /** Сброс адаптации вида, а без speciesId — всей. Журнал остаётся, сброс записывается в него как событие. */
  async reset(speciesId?: string) {
    const species = speciesId === undefined ? null : await this.knowledgeQueries.getSpecies(speciesId);
    return this.prisma.$transaction(async (tx) => {
      const adjustments = await tx.ruleAdjustment.findMany({
        where: { speciesId, feedbackCount: { gt: 0 } },
        orderBy: { ruleId: 'asc' },
      });
      await tx.ruleAdjustment.updateMany({ where: { speciesId }, data: { multiplier: 1, feedbackCount: 0 } });
      const revokedBatchIds = await this.knowledge.revokeAllCuratorSources(speciesId, tx);
      // Событие последним: отзыв, пришедший одновременно, окажется либо целиком до сброса, либо целиком после
      const event = await this.recordEvent(
        {
          type: species ? 'reset_species' : 'reset_all',
          speciesId,
          before: {
            multipliers: adjustments.map(({ ruleId, multiplier, feedbackCount }) => ({
              ruleId,
              multiplier,
              feedbackCount,
            })),
            curatorBatchIds: revokedBatchIds,
          },
          reason: species ? `Сброс адаптации вида «${species.name}»` : 'Сброс всей адаптации',
        },
        tx,
      );
      return { eventId: event.id, resetRules: adjustments.length, revokedSources: revokedBatchIds.length };
    });
  }
}
