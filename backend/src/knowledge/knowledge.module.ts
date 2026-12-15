import { Module } from '@nestjs/common';
import { KnowledgeCommands } from './knowledge.commands.js';
import { KnowledgeQueries } from './knowledge.queries.js';

/** Контекст knowledge: виды, словари признаков, источники, правила, кураторские записи (хранение). */
@Module({
  providers: [KnowledgeQueries, KnowledgeCommands],
  exports: [KnowledgeQueries, KnowledgeCommands],
})
export class KnowledgeModule {}
