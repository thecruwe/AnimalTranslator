import { Injectable } from '@nestjs/common';
import { PrismaService } from '../shared/prisma/prisma.service.js';

/** Чтение данных adaptation. */
@Injectable()
export class AdaptationQueries {
  constructor(private readonly prisma: PrismaService) {}

  /** Множители правил вида. Если правила нет в списке, его множитель равен 1. */
  listAdjustments(speciesId: string) {
    return this.prisma.ruleAdjustment.findMany({ where: { speciesId } });
  }
}
