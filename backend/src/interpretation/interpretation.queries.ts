import { Injectable, NotFoundException } from '@nestjs/common';
import type { InterpretationLog } from '../generated/prisma/client.js';
import { PARAMS } from '../shared/params.js';
import { PrismaService } from '../shared/prisma/prisma.service.js';
import type { InterpretationResult, SignalInput } from './engine/types.js';

/** Ответ вместе с параметрами, при которых он получен: после их изменения старый ответ остаётся объяснимым. */
export type ResultSnapshot = InterpretationResult & { params: typeof PARAMS };

/** Чтение данных interpretation. */
@Injectable()
export class InterpretationQueries {
  constructor(private readonly prisma: PrismaService) {}

  /** Сохранённая трактовка. Отдаётся снимок: сброс и откат после неё ничего в ней не меняют. */
  async getInterpretation(id: string) {
    const log = await this.prisma.interpretationLog.findUnique({ where: { id } });
    if (!log) throw new NotFoundException('Трактовки с таким id нет');
    return toInterpretation(log);
  }
}

export function toInterpretation({ id, createdAt, input, result }: InterpretationLog) {
  return {
    id,
    createdAt: createdAt.toISOString(),
    input: input as unknown as SignalInput,
    ...(result as unknown as ResultSnapshot),
  };
}
