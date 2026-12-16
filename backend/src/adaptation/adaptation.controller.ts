import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import type { z } from 'zod';
import { ApiErrors, INVALID_INPUT } from '../shared/errors/api-errors.decorator.js';
import { AdaptationCommands } from './adaptation.commands.js';
import { AdaptationQueries } from './adaptation.queries.js';
import { limitSchema, resetSchema, speciesFilterSchema } from './adaptation.schemas.js';

const RULE_ID = '5b0c9f0e-6f0f-4d0e-9a53-0d8f5f3a1c11';
const RULE = {
  code: 'purr-contentment',
  interpretation: 'Мурлыканье часто означает, что кошке хорошо: она довольна и спокойна.',
};
const NO_SPECIES = 'Вида «fox» нет в базе';
const SPECIES_QUERY = { name: 'speciesId', required: false, example: 'cat', description: 'Без него — все виды' };

@ApiTags('Адаптация')
@Controller('adaptation')
export class AdaptationController {
  constructor(
    private readonly queries: AdaptationQueries,
    private readonly commands: AdaptationCommands,
  ) {}

  @Get('multipliers')
  @ApiOperation({ summary: 'Правила, множитель которых изменили отзывы' })
  @ApiQuery(SPECIES_QUERY)
  @ApiOkResponse({
    description: 'Правил нет в списке — множитель 1',
    example: [
      {
        ruleId: RULE_ID,
        speciesId: 'cat',
        multiplier: 0.94,
        feedbackCount: 1,
        updatedAt: '2026-12-16T12:00:00.000Z',
        rule: RULE,
      },
    ],
  })
  @ApiErrors({ 404: [NO_SPECIES] })
  multipliers(@Query('speciesId', { schema: speciesFilterSchema }) speciesId?: string) {
    return this.queries.listChangedRules(speciesId);
  }

  @Get('events')
  @ApiOperation({ summary: 'Журнал адаптации, новое сверху' })
  @ApiQuery(SPECIES_QUERY)
  @ApiQuery({ name: 'limit', required: false, example: 100, description: 'От 1 до 500' })
  @ApiOkResponse({
    description: 'С speciesId — события вида и полные сбросы',
    example: [
      {
        id: '0b8e7c1c-3a51-4f5c-8a44-6f2f5d0c7e10',
        seq: 1,
        type: 'feedback_applied',
        speciesId: 'cat',
        ruleId: RULE_ID,
        feedbackId: 'c2a7f1de-90f4-4a3e-b1b5-2f6f0a4f9d21',
        batchId: null,
        before: { multiplier: 1 },
        after: { multiplier: 0.94 },
        reason: 'Отзыв «не подошла»: Кошка была спокойна',
        createdAt: '2026-12-16T12:00:00.000Z',
        rule: RULE,
      },
    ],
  })
  @ApiErrors({ 400: [INVALID_INPUT, 'Слишком большое значение: ожидалось, что число будет <=500'], 404: [NO_SPECIES] })
  events(
    @Query('speciesId', { schema: speciesFilterSchema }) speciesId: string | undefined,
    @Query('limit', { schema: limitSchema }) limit: number,
  ) {
    return this.queries.listEvents({ speciesId, limit });
  }

  @Post('reset')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Сбросить адаптацию вида или всю',
    description: 'Множители возвращаются к 1, источники куратора отзываются. Журнал сохраняется. Всё в одной транзакции.',
  })
  @ApiOkResponse({
    description: 'Сколько правил и источников затронуто',
    example: { eventId: '7d0f3f0a-52c5-4f5b-8f43-1c2b7a9e6d33', resetRules: 1, revokedSources: 0 },
  })
  @ApiErrors({ 400: [INVALID_INPUT, 'scope: Неверный ввод'], 404: [NO_SPECIES] })
  reset(@Body({ schema: resetSchema }) body: z.infer<typeof resetSchema>) {
    return this.commands.reset(body.scope === 'species' ? body.speciesId : undefined);
  }
}
