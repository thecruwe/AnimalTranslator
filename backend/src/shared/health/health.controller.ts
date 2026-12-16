import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiErrors } from '../errors/api-errors.decorator.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** Проверка, что приложение живо и база отвечает. */
@ApiTags('Служебное')
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'Проверить API и базу' })
  @ApiOkResponse({ description: 'Всё работает', example: { status: 'ok', db: 'ok' } })
  @ApiErrors({ 503: ['База данных недоступна'] })
  async health() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      // 503, чтобы фронт и проверяющий сразу видели, что дело в базе, а не в API
      throw new ServiceUnavailableException('База данных недоступна');
    }
    return { status: 'ok', db: 'ok' };
  }
}
