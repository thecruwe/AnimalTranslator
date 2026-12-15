import { Module } from '@nestjs/common';
import { AdaptationCommands } from './adaptation.commands.js';
import { AdaptationQueries } from './adaptation.queries.js';

/** Контекст adaptation: отзывы, множители, журнал событий, сброс, сценарии куратора. */
@Module({
  providers: [AdaptationQueries, AdaptationCommands],
  exports: [AdaptationQueries, AdaptationCommands],
})
export class AdaptationModule {}
