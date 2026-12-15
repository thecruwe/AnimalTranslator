import { Module } from '@nestjs/common';
import { InterpretationCommands } from './interpretation.commands.js';
import { InterpretationQueries } from './interpretation.queries.js';

/** Контекст interpretation: движок трактовки, сценарий трактовки, лог трактовок, приём отзыва на трактовку. */
@Module({
  providers: [InterpretationQueries, InterpretationCommands],
  exports: [InterpretationQueries, InterpretationCommands],
})
export class InterpretationModule {}
