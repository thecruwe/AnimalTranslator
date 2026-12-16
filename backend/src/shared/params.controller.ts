import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PARAMS } from './params.js';

/** Параметры уверенности и адаптации: фронт показывает их, но не хранит свою копию. */
@ApiTags('Адаптация')
@Controller('params')
export class ParamsController {
  @Get()
  @ApiOperation({ summary: 'Параметры уверенности и адаптации' })
  @ApiOkResponse({ description: 'Текущие значения', example: PARAMS })
  params() {
    return PARAMS;
  }
}
