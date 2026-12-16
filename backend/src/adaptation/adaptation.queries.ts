import { Injectable } from '@nestjs/common';
import { KnowledgeQueries } from '../knowledge/index.js';
import { PrismaService } from '../shared/prisma/prisma.service.js';

/** Чтение данных adaptation. */
@Injectable()
export class AdaptationQueries {
  constructor(
    private readonly prisma: PrismaService,
    private readonly knowledge: KnowledgeQueries,
  ) {}

  /** Множители правил вида, а без speciesId — всех видов. Если правила нет в списке, его множитель равен 1. */
  listAdjustments(speciesId?: string) {
    return this.prisma.ruleAdjustment.findMany({ where: { speciesId }, orderBy: { ruleId: 'asc' } });
  }

  /** Множители, которые сейчас отличаются от исходных, с текстом правил. */
  async listChangedRules(speciesId?: string) {
    if (speciesId !== undefined) await this.knowledge.getSpecies(speciesId);
    const changed = (await this.listAdjustments(speciesId)).filter((a) => a.feedbackCount > 0);
    const rules = await this.knowledge.describeRules(changed.map((a) => a.ruleId));
    return changed.map((a) => ({ ...a, rule: rules.get(a.ruleId) ?? null }));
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

  /** Отзывы на одну трактовку: что ответили и как это изменило множитель. Вид тот же, что у ответа applyFeedback. */
  async listFeedback(interpretationId: string) {
    const events = await this.prisma.adaptationEvent.findMany({
      where: { feedback: { interpretationId } },
      include: { feedback: true },
      orderBy: { seq: 'asc' },
    });
    return events.map(({ id, feedback, before, after }) => ({
      feedbackId: feedback!.id,
      eventId: id,
      ruleId: feedback!.ruleId,
      verdict: feedback!.verdict,
      before: (before as { multiplier: number }).multiplier,
      after: (after as { multiplier: number }).multiplier,
    }));
  }

  /** Журнал, новое сверху. С speciesId — события вида и полные сбросы: они его тоже касались. */
  async listEvents({ speciesId, limit }: { speciesId?: string; limit: number }) {
    if (speciesId !== undefined) await this.knowledge.getSpecies(speciesId);
    const events = await this.prisma.adaptationEvent.findMany({
      where: speciesId === undefined ? {} : { OR: [{ speciesId }, { type: 'reset_all' }] },
      orderBy: { seq: 'desc' },
      take: limit,
    });
    const rules = await this.knowledge.describeRules(events.flatMap((e) => e.ruleId ?? []));
    return events.map((e) => ({ ...e, rule: (e.ruleId && rules.get(e.ruleId)) || null }));
  }
}
