import { Module } from '@nestjs/common';
import { KnowledgeModule } from '../knowledge/index.js';
import { AdaptationCommands } from './adaptation.commands.js';
import { AdaptationQueries } from './adaptation.queries.js';

/** Контекст adaptation: отзывы, множители, журнал событий, сброс, сценарии куратора. */
@Module({
  imports: [KnowledgeModule],
  providers: [AdaptationQueries, AdaptationCommands],
  exports: [AdaptationQueries, AdaptationCommands],
})
export class AdaptationModule {}
