import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

/** Проверка, что приложение живо и база отвечает. */
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async health() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      // 503, чтобы фронт и проверяющий сразу видели, что дело в базе, а не в API
      throw new ServiceUnavailableException({ status: 'error', db: 'unavailable' });
    }
    return { status: 'ok', db: 'ok' };
  }
}
