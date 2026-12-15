import { Module } from '@nestjs/common';
import { AdaptationModule } from './adaptation/index.js';
import { InterpretationModule } from './interpretation/index.js';
import { KnowledgeModule } from './knowledge/index.js';
import { HealthController } from './shared/health/health.controller.js';
import { PingController } from './shared/health/ping.controller.js';
import { ParamsController } from './shared/params.controller.js';
import { PrismaModule } from './shared/prisma/prisma.module.js';

@Module({
  imports: [PrismaModule, KnowledgeModule, AdaptationModule, InterpretationModule],
  controllers: [HealthController, PingController, ParamsController],
})
export class AppModule {}
