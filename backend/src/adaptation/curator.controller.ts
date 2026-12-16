import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { z } from 'zod';
import { KnowledgeQueries } from '../knowledge/index.js';
import { ApiErrors, INVALID_INPUT } from '../shared/errors/api-errors.decorator.js';
import { AdaptationCommands } from './adaptation.commands.js';
import { curatorSourceSchema } from './adaptation.schemas.js';

const { ruleId, source, quote } = curatorSourceSchema.meta()!.example as z.infer<typeof curatorSourceSchema>;
const BATCH_ID = '3f1d8b7e-1d8a-4f4e-9d0b-7b7a2a4b5c60';
const ADDED = {
  batchId: BATCH_ID,
  eventId: '7d0f3f0a-52c5-4f5b-8f43-1c2b7a9e6d33',
  ruleId,
  sourceCode: `cur-${BATCH_ID}`,
};

/** Куратор только добавляет источник к существующему правилу и откатывает это (ADR 0008). */
@ApiTags('Куратор')
@Controller('curator/sources')
export class CuratorController {
  constructor(
    private readonly knowledge: KnowledgeQueries,
    private readonly commands: AdaptationCommands,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Источники, добавленные куратором, включая откаченные' })
  @ApiOkResponse({
    description: 'Новое сверху',
    example: [
      {
        batchId: BATCH_ID,
        status: 'active',
        createdAt: '2026-12-16T12:00:00.000Z',
        revokedAt: null,
        rule: {
          id: ruleId,
          code: 'purr-contentment',
          speciesId: 'cat',
          interpretation: 'Мурлыканье может означать, что кошке хорошо: она довольна и спокойна.',
        },
        source: { code: `cur-${BATCH_ID}`, doi: null, isbn: null, ...source },
        quote,
      },
    ],
  })
  list() {
    return this.knowledge.listCuratorSources();
  }

  @Post()
  @ApiOperation({ summary: 'Добавить новый источник с цитатой к существующему правилу' })
  @ApiCreatedResponse({ description: 'batchId нужен для отката', example: ADDED })
  @ApiErrors({
    400: [INVALID_INPUT, 'source: у источника нет ни одной ссылки: укажи doi, isbn или url'],
    404: ['Действующего правила с таким id нет'],
    409: ['Правило уже ссылается на этот источник: Автор и др., год'],
  })
  add(@Body({ schema: curatorSourceSchema }) body: z.infer<typeof curatorSourceSchema>) {
    return this.commands.addCuratorSource(body);
  }

  @Post(':batchId/revoke')
  @HttpCode(200)
  @ApiOperation({ summary: 'Откатить добавленный источник', description: 'Строки остаются в базе со статусом revoked.' })
  @ApiOkResponse({ description: 'Откачено', example: ADDED })
  @ApiErrors({ 404: ['Такой записи куратора нет'], 409: ['Эта запись куратора уже откачена'] })
  revoke(@Param('batchId') batchId: string) {
    return this.commands.revokeCuratorSource(batchId);
  }
}
