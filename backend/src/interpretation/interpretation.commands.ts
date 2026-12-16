import { BadRequestException, Injectable } from '@nestjs/common';
import { AdaptationCommands, AdaptationQueries, type NewFeedback } from '../adaptation/index.js';
import type { Prisma } from '../generated/prisma/client.js';
import { KnowledgeQueries } from '../knowledge/index.js';
import { PARAMS } from '../shared/params.js';
import { PrismaService } from '../shared/prisma/prisma.service.js';
import { interpret } from './engine/interpret.js';
import type { SignalInput } from './engine/types.js';
import { InterpretationQueries, type ResultSnapshot, toInterpretation } from './interpretation.queries.js';

const toJson = (value: object) => value as unknown as Prisma.InputJsonObject;

/** Изменение данных interpretation. */
@Injectable()
export class InterpretationCommands {
  constructor(
    private readonly prisma: PrismaService,
    private readonly queries: InterpretationQueries,
    private readonly knowledge: KnowledgeQueries,
    private readonly adaptation: AdaptationQueries,
    private readonly adaptationCommands: AdaptationCommands,
  ) {}

  /** Трактует сигнал и сохраняет полный снимок ответа. */
  async interpret(speciesId: string, input: SignalInput) {
    const species = await this.knowledge.getSpeciesKnowledge(speciesId);
    const adaptations = await this.adaptation.getRuleAdaptations(speciesId);
    const result: ResultSnapshot = { ...interpret(species, input, adaptations), params: PARAMS };
    const log = await this.prisma.interpretationLog.create({
      data: {
        speciesId,
        input: toJson(input),
        parsed: toJson(result.parsed),
        outcome: result.outcome,
        result: toJson(result),
      },
    });
    return { ...toInterpretation(log), feedback: [] };
  }

  /** Принимает отзыв. Оценить можно только правило, которое было в этой трактовке. */
  async giveFeedback(interpretationId: string, feedback: Pick<NewFeedback, 'ruleId' | 'verdict' | 'reason'>) {
    const { species, interpretation, alternatives, belowThreshold } =
      await this.queries.getSnapshot(interpretationId);
    const shown = [interpretation, ...alternatives, ...belowThreshold];
    if (!shown.some((c) => c?.ruleId === feedback.ruleId)) {
      throw new BadRequestException('Этого правила не было в трактовке');
    }
    return this.adaptationCommands.applyFeedback({ ...feedback, interpretationId, speciesId: species.id });
  }
}
