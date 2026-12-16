import { z } from 'zod';

// Объекты строгие: опечатка в названии поля — ошибка 400, а не молча пропущенный признак

export const interpretSchema = z
  .strictObject({
    speciesId: z.string().min(1).max(50),
    features: z
      .array(z.string().min(1).max(100))
      .max(50)
      .default([])
      .describe('Коды признаков вида из GET /api/species/{id}: сигналы и контекст'),
    text: z.string().max(1000).optional().describe('Свободное описание. Дополняет признаки по словарю синонимов'),
  })
  .meta({ example: { speciesId: 'cat', features: ['purring'], text: 'Сидим у ветеринара' } });

export const feedbackSchema = z
  .strictObject({
    ruleId: z.string().min(1).max(100).describe('ruleId трактовки или альтернативы из ответа'),
    verdict: z.enum(['fits', 'doesnt_fit']),
    reason: z.string().trim().min(1).max(500).optional(),
  })
  .meta({
    example: {
      ruleId: '5b0c9f0e-6f0f-4d0e-9a53-0d8f5f3a1c11',
      verdict: 'doesnt_fit',
      reason: 'Кошка была спокойна',
    },
  });
