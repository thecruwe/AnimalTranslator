import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service.js';

// Глобальный: база нужна почти каждому модулю, импортировать её везде незачем
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
