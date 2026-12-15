import { Controller, Get } from '@nestjs/common';

/**
 * Лёгкая проверка, что API запущено. В базу не ходит: её дёргают keep-alive и health check Render,
 * и база (Neon) может спокойно засыпать без запросов.
 */
@Controller('ping')
export class PingController {
  @Get()
  ping() {
    return { status: 'ok' };
  }
}
