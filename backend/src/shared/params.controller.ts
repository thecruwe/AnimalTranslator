import { Controller, Get } from '@nestjs/common';
import { PARAMS } from './params.js';

/** Параметры уверенности и адаптации: фронт показывает их, но не хранит свою копию. */
@Controller('params')
export class ParamsController {
  @Get()
  params() {
    return PARAMS;
  }
}
