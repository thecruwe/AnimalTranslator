import { Module } from '@nestjs/common';
import { KnowledgeModule } from '../knowledge/index.js';
import { AdaptationController } from './adaptation.controller.js';
import { AdaptationCommands } from './adaptation.commands.js';
import { AdaptationQueries } from './adaptation.queries.js';
import { CuratorController } from './curator.controller.js';

/** Контекст adaptation: отзывы, множители, журнал событий, сброс, сценарии куратора. */
@Module({
  imports: [KnowledgeModule],
  controllers: [AdaptationController, CuratorController],
  providers: [AdaptationQueries, AdaptationCommands],
  exports: [AdaptationQueries, AdaptationCommands],
})
export class AdaptationModule {}
