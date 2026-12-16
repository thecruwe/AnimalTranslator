import { Module } from '@nestjs/common';
import { AdaptationModule } from '../adaptation/index.js';
import { KnowledgeModule } from '../knowledge/index.js';
import { InterpretationController } from './interpretation.controller.js';
import { InterpretationCommands } from './interpretation.commands.js';
import { InterpretationQueries } from './interpretation.queries.js';

/** Контекст interpretation: движок трактовки, сценарий трактовки, лог трактовок, приём отзыва на трактовку. */
@Module({
  imports: [KnowledgeModule, AdaptationModule],
  controllers: [InterpretationController],
  providers: [InterpretationQueries, InterpretationCommands],
  exports: [InterpretationQueries, InterpretationCommands],
})
export class InterpretationModule {}
