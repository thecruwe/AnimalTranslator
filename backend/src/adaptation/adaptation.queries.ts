import { Injectable } from '@nestjs/common';
import { PrismaService } from '../shared/prisma/prisma.service.js';

/** Чтение данных adaptation. */
@Injectable()
export class AdaptationQueries {
  constructor(private readonly prisma: PrismaService) {}

  /** Множители правил вида, а без speciesId — всех видов. Если правила нет в списке, его множитель равен 1. */
  listAdjustments(speciesId?: string) {
    return this.prisma.ruleAdjustment.findMany({ where: { speciesId }, orderBy: { ruleId: 'asc' } });
  }

  /**
   * Что сейчас влияет на правила вида: множитель и события журнала после последнего сброса,
   * который касался вида (reset_species этого вида или reset_all).
   */
  async getRuleAdaptations(speciesId: string) {
    const lastReset = await this.prisma.adaptationEvent.findFirst({
      where: { OR: [{ type: 'reset_all' }, { type: 'reset_species', speciesId }] },
      orderBy: { seq: 'desc' },
    });
    const events = await this.prisma.adaptationEvent.findMany({
      where: { speciesId, ruleId: { not: null }, seq: { gt: lastReset?.seq ?? 0 } },
      orderBy: { seq: 'asc' },
    });
    const multipliers = new Map((await this.listAdjustments(speciesId)).map((a) => [a.ruleId, a.multiplier]));
    const ruleIds = new Set([...multipliers.keys(), ...events.map((e) => e.ruleId!)]);
    return new Map(
      [...ruleIds].map((ruleId) => [
        ruleId,
        {
          multiplier: multipliers.get(ruleId) ?? 1,
          events: events
            .filter((e) => e.ruleId === ruleId)
            .map(({ id, seq, type, before, after, reason, createdAt }) => ({
              id,
              seq,
              type,
              before,
              after,
              reason,
              createdAt: createdAt.toISOString(),
            })),
        },
      ]),
    );
  }

  /** Журнал, новое сверху. С speciesId — события вида и полные сбросы: они его тоже касались. */
  listEvents({ speciesId, limit }: { speciesId?: string; limit: number }) {
    return this.prisma.adaptationEvent.findMany({
      where: speciesId === undefined ? {} : { OR: [{ speciesId }, { type: 'reset_all' }] },
      orderBy: { seq: 'desc' },
      take: limit,
    });
  }
}
