import { Module } from '@nestjs/common';
import { KnowledgeController } from './knowledge.controller.js';
import { KnowledgeCommands } from './knowledge.commands.js';
import { KnowledgeQueries } from './knowledge.queries.js';

/** Контекст knowledge: виды, словари признаков, источники, правила, кураторские записи (хранение). */
@Module({
  controllers: [KnowledgeController],
  providers: [KnowledgeQueries, KnowledgeCommands],
  exports: [KnowledgeQueries, KnowledgeCommands],
})
export class KnowledgeModule {}
