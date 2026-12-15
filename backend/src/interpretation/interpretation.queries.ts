import { Injectable } from '@nestjs/common';
import { PrismaService } from '../shared/prisma/prisma.service.js';

/** Чтение данных interpretation. */
@Injectable()
export class InterpretationQueries {
  constructor(private readonly prisma: PrismaService) {}

  findLog(id: string) {
    return this.prisma.interpretationLog.findUnique({ where: { id } });
  }
}
