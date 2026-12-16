import { Controller, Get, Param } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ApiErrors } from '../shared/errors/api-errors.decorator.js';
import { KnowledgeQueries } from './knowledge.queries.js';

@ApiTags('Знания')
@Controller('species')
export class KnowledgeController {
  constructor(private readonly queries: KnowledgeQueries) {}

  @Get()
  @ApiOperation({ summary: 'Виды животных' })
  @ApiOkResponse({
    description: 'ruleCount 0 — для вида пока нет данных',
    example: [
      { id: 'cat', name: 'Кошка', latinName: 'Felis catus', ruleCount: 6 },
      { id: 'horse', name: 'Лошадь', latinName: 'Equus caballus', ruleCount: 0 },
    ],
  })
  list() {
    return this.queries.listSpecies();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Словарь признаков вида и правила с источниками' })
  @ApiOkResponse({
    description: 'Только действующие записи',
    example: {
      id: 'cat',
      name: 'Кошка',
      latinName: 'Felis catus',
      features: [
        { code: 'hissing', kind: 'signal', category: 'звук', label: 'Шипит', synonyms: ['шипит', 'шипение'] },
      ],
      rules: [
        {
          id: '5b0c9f0e-6f0f-4d0e-9a53-0d8f5f3a1c11',
          code: 'hiss-warning',
          interpretation:
            'Кошка предупреждает: не подходи. Она защищается или напугана внезапным появлением противника.',
          baseWeight: 0.7,
          conditions: [
            { feature: 'hissing', role: 'required' },
            { feature: 'fur-raised', role: 'supporting' },
          ],
          sources: [
            {
              code: 'tavernier-2020',
              title: 'Feline vocal communication',
              doi: '10.4142/jvs.2020.21.e18',
              evidenceLevel: 'B',
              verification: 'verified',
              origin: 'seed',
              locator: 'Раздел «Hiss»',
            },
          ],
        },
      ],
    },
  })
  @ApiErrors({ 404: ['Вида «fox» нет в базе'] })
  get(@Param('id') id: string) {
    return this.queries.getCatalog(id);
  }
}
