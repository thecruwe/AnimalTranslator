import { applyDecorators } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';
import type { ApiErrorBody } from './api-exception.filter.js';

/** Описывает в Swagger ответы с ошибкой: статус → [что значит, пример сообщения]. */
export function ApiErrors(errors: Record<number, [message: string, ...details: string[]]>) {
  return applyDecorators(
    ...Object.entries(errors).map(([status, [message, ...details]]) => {
      const example: ApiErrorBody = { statusCode: Number(status), message, details };
      return ApiResponse({ status: Number(status), description: message, example });
    }),
  );
}

export const INVALID_INPUT = 'Запрос не прошёл проверку';
