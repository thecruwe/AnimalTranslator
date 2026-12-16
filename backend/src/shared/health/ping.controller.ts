import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';

/**
 * Лёгкая проверка, что API запущено. В базу не ходит: её дёргают keep-alive и health check Render,
 * и база (Neon) может спокойно засыпать без запросов.
 */
@ApiTags('Служебное')
@Controller('ping')
export class PingController {
  @Get()
  @ApiOperation({ summary: 'Проверить, что API запущено (без базы)' })
  @ApiOkResponse({ description: 'API запущено', example: { status: 'ok' } })
  ping() {
    return { status: 'ok' };
  }
}
