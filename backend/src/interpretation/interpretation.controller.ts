import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { z } from 'zod';
import { ApiErrors, INVALID_INPUT } from '../shared/errors/api-errors.decorator.js';
import { InterpretationCommands } from './interpretation.commands.js';
import { FEEDBACK_EXAMPLE, INTERPRETATION_EXAMPLE } from './interpretation.examples.js';
import { InterpretationQueries } from './interpretation.queries.js';
import { feedbackSchema, interpretSchema } from './interpretation.schemas.js';

const NOT_FOUND = 'Трактовки с таким id нет';

@ApiTags('Трактовка')
@Controller('interpretations')
export class InterpretationController {
  constructor(
    private readonly queries: InterpretationQueries,
    private readonly commands: InterpretationCommands,
  ) {}

  @Post()
  @ApiOperation({
    summary: 'Трактовать сигнал',
    description:
      'Нехватка данных — не ошибка: ответ 201 с outcome insufficient_data или no_species_data и причинами в reasons. ' +
      'Уверенность — степень опоры на данные, а не вероятность.',
  })
  @ApiCreatedResponse({ description: 'Трактовка сохранена в лог', example: INTERPRETATION_EXAMPLE })
  @ApiErrors({ 400: [INVALID_INPUT, 'features: Неверный ввод'], 404: ['Вида «fox» нет в базе'] })
  interpret(@Body({ schema: interpretSchema }) { speciesId, ...input }: z.infer<typeof interpretSchema>) {
    return this.commands.interpret(speciesId, input);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Сохранённая трактовка',
    description:
      'Снимок на момент ответа: сброс и откат после него ничего в нём не меняют. В feedback — отзывы на эту трактовку.',
  })
  @ApiOkResponse({ description: 'Снимок', example: INTERPRETATION_EXAMPLE })
  @ApiErrors({ 404: [NOT_FOUND] })
  get(@Param('id') id: string) {
    return this.queries.getInterpretation(id);
  }

  @Post(':id/feedback')
  @ApiOperation({
    summary: 'Отзыв на трактовку',
    description:
      'Меняет только множитель правила в границах из GET /api/params. Уровень и потолок не меняются. ' +
      'На каждое правило в трактовке принимается один отзыв.',
  })
  @ApiCreatedResponse({ description: 'Множитель до и после', example: FEEDBACK_EXAMPLE })
  @ApiErrors({
    400: ['Этого правила не было в трактовке'],
    404: [NOT_FOUND],
    409: ['Отзыв на эту трактовку уже есть, второй раз он не учитывается'],
  })
  giveFeedback(@Param('id') id: string, @Body({ schema: feedbackSchema }) body: z.infer<typeof feedbackSchema>) {
    return this.commands.giveFeedback(id, body);
  }
}
