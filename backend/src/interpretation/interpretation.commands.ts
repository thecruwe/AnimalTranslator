import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../shared/prisma/prisma.service.js';

type NewLog = Omit<Prisma.InterpretationLogCreateInput, 'id' | 'createdAt'>;

/** Изменение данных interpretation. */
@Injectable()
export class InterpretationCommands {
  constructor(private readonly prisma: PrismaService) {}

  saveLog(log: NewLog) {
    return this.prisma.interpretationLog.create({ data: log });
  }
}
