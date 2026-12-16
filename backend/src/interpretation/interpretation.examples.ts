import { PARAMS } from '../shared/params.js';

// Примеры для Swagger: настоящий ответ API на seed-данных, у каждой трактовки оставлен один источник
export const INTERPRETATION_EXAMPLE = {
  id: 'c98a9cb1-f1de-4800-a294-4d312f9d8382',
  createdAt: '2026-12-16T12:00:53.868Z',
  input: {
    text: 'Сидим у ветеринара',
    features: ['purring'],
  },
  outcome: 'interpreted',
  species: {
    id: 'cat',
    name: 'Кошка',
  },
  parsed: {
    signals: [
      {
        code: 'purring',
        label: 'Мурлычет',
      },
    ],
    context: [
      {
        code: 'at-vet',
        label: 'На приёме у ветеринара',
      },
    ],
    unknown: [],
    text: {
      negated: [],
      recognized: [
        {
          code: 'at-vet',
          label: 'На приёме у ветеринара',
          phrase: 'у ветеринара',
        },
      ],
      unrecognizedWords: ['Сидим'],
    },
    conflicts: [],
  },
  interpretation: {
    ruleId: 'a1361f0d-e69e-4fda-b5ba-95fa607c949d',
    ruleCode: 'purr-vet-stress',
    interpretation: 'У ветеринара мурлыканье может быть признаком стресса, а не удовольствия.',
    confidence: 0.6,
    grade: 'high',
    evidenceLevel: 'B',
    breakdown: {
      baseWeight: 0.6,
      sourceBonus: 0,
      bonusSources: [],
      sourceStrength: 0.6,
      featureMatch: 1,
      contextFit: 1,
      multiplier: 1,
      raw: 0.6,
      ceiling: 0.7,
      capped: false,
    },
    matched: [
      {
        code: 'at-vet',
        role: 'required',
        label: 'На приёме у ветеринара',
      },
      {
        code: 'purring',
        role: 'required',
        label: 'Мурлычет',
      },
    ],
    missingSupporting: [],
    unaccountedContext: [],
    sources: [
      {
        code: 'vliegenthart-2025',
        citation:
          'Vliegenthart T., Szatmári V. (2025). A New, Easy-to-Learn, Fear-Free Method to Stop Purring During Cardiac Auscultation in Cats. Animals, 15(2), 236',
        authors: 'Vliegenthart T., Szatmári V.',
        year: 2025,
        title: 'A New, Easy-to-Learn, Fear-Free Method to Stop Purring During Cardiac Auscultation in Cats',
        doi: '10.3390/ani15020236',
        isbn: null,
        url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11758303/',
        evidenceLevel: 'C',
        verification: 'verified',
        verificationNote:
          'Полный текст открыт через Europe PMC 2026-12-16, цитаты сверены с ним дословно. Уровень C: статья о приёме аускультации. Причины мурлыканья упомянуты во введении со ссылкой на другие работы, стресс у кошек не измеряли.',
        origin: 'seed',
        quote:
          'However, they can also purr during unpleasant, stressful or painful situations, such as during examinations or procedures in veterinarians’ consultation rooms',
        locator: 'Раздел 1 «Introduction», абзац 1',
        paraphraseRu:
          'Кошки могут мурлыкать и в неприятных, стрессовых или болезненных ситуациях, например во время осмотра или процедур у ветеринара.',
      },
    ],
    adaptationEvents: [],
  },
  alternatives: [
    {
      ruleId: '96e858eb-881a-46af-9b0d-0885e9e3be38',
      ruleCode: 'purr-contentment',
      interpretation: 'Мурлыканье часто означает, что кошке хорошо: она довольна и спокойна.',
      confidence: 0.28,
      grade: 'low',
      evidenceLevel: 'B',
      breakdown: {
        baseWeight: 0.6,
        sourceBonus: 0,
        bonusSources: [],
        sourceStrength: 0.6,
        featureMatch: 0.667,
        contextFit: 0.7,
        multiplier: 1,
        raw: 0.28,
        ceiling: 0.7,
        capped: false,
      },
      matched: [
        {
          code: 'purring',
          role: 'required',
          label: 'Мурлычет',
        },
      ],
      missingSupporting: [
        {
          code: 'human-contact',
          label: 'Общается с человеком: гладят, сидит рядом',
        },
      ],
      unaccountedContext: [
        {
          code: 'at-vet',
          label: 'На приёме у ветеринара',
        },
      ],
      sources: [
        {
          code: 'tavernier-2020',
          citation:
            'Tavernier C., Ahmed S., Houpt K. A., Yeon S. C. (2020). Feline vocal communication. Journal of Veterinary Science, 21(1), e18',
          authors: 'Tavernier C., Ahmed S., Houpt K. A., Yeon S. C.',
          year: 2020,
          title: 'Feline vocal communication',
          doi: '10.4142/jvs.2020.21.e18',
          isbn: null,
          url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7000907/',
          evidenceLevel: 'B',
          verification: 'verified',
          verificationNote:
            'Полный текст открыт через Europe PMC 2026-12-16, цитаты сверены с ним дословно. Уровень B: рецензируемый обзор, собственных измерений нет.',
          origin: 'seed',
          quote: 'It has been described as a demonstration of pleasurable situation and low level of excitement',
          locator: 'Раздел «Purr», абзац 2',
          paraphraseRu: 'Мурлыканье описывают как проявление приятной ситуации и слабого возбуждения.',
        },
      ],
      adaptationEvents: [],
    },
  ],
  belowThreshold: [],
  incomplete: [
    {
      matched: [
        {
          code: 'purring',
          label: 'Мурлычет',
        },
      ],
      missing: [
        {
          code: 'sick-or-injured',
          label: 'Больна или травмирована',
        },
      ],
      ruleCode: 'purr-pain',
    },
  ],
  reasons: [],
  params: PARAMS,
  feedback: [],
};

export const FEEDBACK_EXAMPLE = {
  feedbackId: 'e8ad992f-d330-414e-8d09-63b92278ca49',
  eventId: '8380a084-f743-41d5-961e-78b5aaf7a745',
  ruleId: INTERPRETATION_EXAMPLE.interpretation.ruleId,
  verdict: 'fits',
  before: 1,
  after: 1.06,
};
