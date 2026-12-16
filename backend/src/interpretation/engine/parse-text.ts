import type { EngineFeature, ParsedText } from './types.js';

interface Word {
  original: string;
  normalized: string;
}

const toWords = (text: string): Word[] =>
  (text.match(/[\p{L}\p{N}]+/gu) ?? []).map((original) => ({
    original,
    normalized: original.toLowerCase().replaceAll('ё', 'е'),
  }));

/**
 * Ищет в тексте синонимы признаков вида. Совпадают только целые слова, идущие подряд: догадок по похожим словам нет.
 * «Не» прямо перед синонимом считается отрицанием; более сложные отрицания («совсем не похоже, что шипит») не разбираются.
 */
export function parseText(text: string, features: EngineFeature[]): ParsedText {
  const words = toWords(text);
  const used = new Set<number>();
  const recognized: ParsedText['recognized'] = [];
  const negated: ParsedText['negated'] = [];

  for (const { code, label, synonyms } of features) {
    const matches = synonyms
      .map((synonym) => toWords(synonym).map((w) => w.normalized))
      .filter((synonym) => synonym.length > 0)
      .flatMap((synonym) =>
        words.flatMap((_, start) =>
          synonym.every((word, i) => words[start + i]?.normalized === word)
            ? [{ start, length: synonym.length, negated: words[start - 1]?.normalized === 'не' }]
            : [],
        ),
      );
    if (matches.length === 0) continue;

    for (const m of matches) {
      for (let i = m.negated ? -1 : 0; i < m.length; i++) used.add(m.start + i);
    }
    // Утверждение важнее отрицания («сначала не шипит, потом шипит»), длинная фраза понятнее короткой
    const affirmed = matches.filter((m) => !m.negated);
    const [best] = (affirmed.length > 0 ? affirmed : matches).sort((a, b) => b.length - a.length || a.start - b.start);
    const from = best.negated ? best.start - 1 : best.start;
    const phrase = words
      .slice(from, best.start + best.length)
      .map((w) => w.original)
      .join(' ');
    (best.negated ? negated : recognized).push({ code, label, phrase });
  }

  return { recognized, negated, unrecognizedWords: words.filter((_, i) => !used.has(i)).map((w) => w.original) };
}
