import { Injectable } from '@nestjs/common';
import { PrismaService } from '../shared/prisma/prisma.service.js';

/** Чтение данных knowledge. */
@Injectable()
export class KnowledgeQueries {
  constructor(private readonly prisma: PrismaService) {}

  listSpecies() {
    return this.prisma.species.findMany({ orderBy: { id: 'asc' } });
  }
}
