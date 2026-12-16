import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import type { Response } from 'express';

/** Единый вид ошибки API: message можно показать пользователю, details — список проблем ввода (может быть пуст). */
export interface ApiErrorBody {
  statusCode: number;
  message: string;
  details: string[];
}

/** Коды Prisma: база не отвечает, не уложилась в таймаут или закрыла соединение. */
const DB_UNAVAILABLE = new Set<unknown>(['P1001', 'P1002', 'P1008', 'P1017']);

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const body = this.toBody(exception);
    if (body.statusCode >= 500) this.logger.error(exception);
    host.switchToHttp().getResponse<Response>().status(body.statusCode).json(body);
  }

  private toBody(exception: unknown): ApiErrorBody {
    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      const response = exception.getResponse();
      const message = typeof response === 'string' ? response : (response as { message?: unknown }).message;
      // Список сообщений приходит от проверки ввода по Zod-схеме
      if (Array.isArray(message)) return { statusCode, message: 'Запрос не прошёл проверку', details: message };
      return { statusCode, message: typeof message === 'string' ? message : exception.message, details: [] };
    }
    if (DB_UNAVAILABLE.has((exception as { code?: unknown } | null)?.code)) {
      return { statusCode: 503, message: 'База данных недоступна. Попробуйте позже.', details: [] };
    }
    return { statusCode: 500, message: 'Внутренняя ошибка сервера', details: [] };
  }
}
