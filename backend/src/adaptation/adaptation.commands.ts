import { Injectable } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../shared/prisma/prisma.service.js';

type NewEvent = Omit<Prisma.AdaptationEventUncheckedCreateInput, 'id' | 'seq' | 'createdAt'>;

/** Изменение данных adaptation. */
@Injectable()
export class AdaptationCommands {
  constructor(private readonly prisma: PrismaService) {}

  /** Дописывает событие в журнал. Менять и удалять события нельзя. */
  recordEvent(event: NewEvent, tx: Prisma.TransactionClient = this.prisma) {
    return tx.adaptationEvent.create({ data: event });
  }
}
