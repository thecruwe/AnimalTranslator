import { join } from 'node:path';
import { loadSeed } from '../../seed/load-seed.js';
import { PARAMS } from '../../shared/params.js';
import { interpret } from './interpret.js';
import type { RuleAdaptation, SpeciesKnowledge } from './types.js';

// Эталонные случаи проверяются на настоящих правилах из prisma/seed-data, а не на подобранных под тест
const seed = loadSeed(join(import.meta.dirname, '../../../prisma/seed-data'));

/** Вид из seed-файлов в том виде, в каком движок получает его из базы. id правила здесь равен коду. */
function species(id: string): SpeciesKnowledge {
  const { name, features, rules } = seed.species.find((s) => s.id === id)!;
  return {
    id,
    name,
    features: features.map((f) => ({ ...f, status: 'active' })),
    rules: rules.map((r) => ({
      ...r,
      id: r.code,
      status: 'active',
      sources: r.sources.map(({ source: code, ...quote }) => {
        const s = seed.sources.find((x) => x.code === code)!;
        const links = { doi: s.doi ?? null, isbn: s.isbn ?? null, url: s.url ?? null };
        const note = s.verificationNote ?? null;
        return { ...s, ...quote, ...links, verificationNote: note, origin: 'seed', status: 'active' };
      }),
    })),
  };
}

const ask = (id: string, features: string[], text?: string) => interpret(species(id), { features, text });
const codes = (candidates: { ruleCode: string }[]) => candidates.map((c) => c.ruleCode);

describe('reference cases on the real rules', () => {
  it.each([
    ['cat', ['purring', 'human-contact'], 'purr-contentment'],
    ['cat', ['purring', 'sick-or-injured'], 'purr-pain'],
    ['cat', ['tail-up', 'approaching-human', 'rubbing'], 'tail-up-friendly'],
    ['cat', ['hissing'], 'hiss-warning'],
    ['cat', ['eyes-squinted', 'ears-rotated-out', 'head-low'], 'face-pain'],
    ['dog', ['play-bow', 'playing'], 'play-bow-invite'],
    ['dog', ['tail-low', 'ears-back', 'trembling'], 'fear-posture'],
    ['dog', ['growling', 'body-stiff'], 'growl-warning'],
    ['dog', ['growling', 'playing'], 'growl-play'],
    ['dog', ['growling', 'stranger-approaching'], 'growl-warning'],
    ['dog', ['tail-wagging-loose'], 'wag-friendly'],
    ['dog', ['lip-licking', 'stranger-approaching'], 'lick-appeasement'],
    ['chicken', ['alarm-call', 'is-rooster', 'predator-above'], 'alarm-aerial'],
    ['chicken', ['alarm-call', 'is-rooster', 'predator-ground'], 'alarm-ground'],
    ['chicken', ['food-call', 'is-rooster', 'hens-near'], 'food-call-courtship'],
    ['chicken', ['food-call', 'is-broody-hen', 'chicks-near'], 'food-call-maternal'],
    ['chicken', ['chick-distress-call', 'alone'], 'chick-distress'],
  ])('%s %j → %s', (id, features, ruleCode) => {
    const result = ask(id, features);
    expect(result).toMatchObject({ outcome: 'interpreted', interpretation: { ruleCode }, reasons: [] });
    expect(result.interpretation!.sources[0].quote).not.toBe('');
  });

  it('purring at the vet means stress rather than pleasure', () => {
    const { interpretation, alternatives } = ask('cat', ['purring', 'at-vet']);
    expect(interpretation).toMatchObject({ ruleCode: 'purr-vet-stress', confidence: 0.6 });
    const [pleasure] = alternatives;
    expect(pleasure).toMatchObject({ ruleCode: 'purr-contentment', confidence: 0.28 });
    expect(pleasure.unaccountedContext).toMatchObject([{ code: 'at-vet' }]);

    // Порядок не держится на штрафе за контекст: без него стресс всё равно выше
    const withoutContext = (c: typeof pleasure) => c.breakdown.sourceStrength * c.breakdown.featureMatch;
    expect(withoutContext(interpretation!)).toBeGreaterThan(withoutContext(pleasure));
  });

  it('purring at the vet while being petted is ambiguous: equal confidence, the more specific rule first', () => {
    const { interpretation, alternatives } = ask('cat', ['purring', 'at-vet', 'human-contact']);
    expect(codes([interpretation!, ...alternatives])).toEqual(['purr-vet-stress', 'purr-contentment']);
    expect(alternatives[0].confidence).toBe(interpretation!.confidence);
  });

  it('shows how the confidence was calculated', () => {
    expect(ask('dog', ['growling', 'stranger-approaching']).interpretation).toMatchObject({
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
      matched: [{ code: 'growling', role: 'required' }],
      missingSupporting: [{ code: 'body-stiff' }],
      unaccountedContext: [{ code: 'stranger-approaching' }],
    });
  });
});

describe('insufficient data', () => {
  const reasons = (id: string, features: string[], text?: string) => {
    const result = ask(id, features, text);
    expect(result.interpretation).toBeNull();
    expect(result.alternatives).toEqual([]);
    return { outcome: result.outcome, reasons: result.reasons.map((r) => r.code) };
  };

  it('nothing entered', () => {
    expect(reasons('cat', [])).toEqual({ outcome: 'insufficient_data', reasons: ['nothing_recognized'] });
  });

  it('context without a signal', () => {
    expect(reasons('dog', ['stranger-approaching'])).toEqual({ outcome: 'insufficient_data', reasons: ['no_signal'] });
  });

  it('a signal without a rule', () => {
    expect(reasons('dog', ['trembling'])).toEqual({ outcome: 'insufficient_data', reasons: ['no_matching_rule'] });
  });

  it('the best match is below the threshold', () => {
    expect(reasons('dog', ['tail-low'])).toEqual({ outcome: 'insufficient_data', reasons: ['below_threshold'] });
    expect(codes(ask('dog', ['tail-low']).belowThreshold)).toEqual(['fear-posture']);
  });

  it('a required feature is missing, and the answer names it', () => {
    const result = ask('chicken', ['alarm-call', 'is-rooster']);
    expect(result.outcome).toBe('insufficient_data');
    expect(result.reasons.map((r) => r.message)).toContain(
      'К «Тревожный крик», «Петух» не хватает обязательных признаков: «Хищник в воздухе».',
    );
  });

  it('a dog does not purr: cat rules are never used', () => {
    expect(reasons('dog', ['purring'])).toEqual({
      outcome: 'insufficient_data',
      reasons: ['unknown_features', 'nothing_recognized'],
    });
    expect(reasons('dog', [], 'собака мурлычет')).toMatchObject({ outcome: 'insufficient_data' });
  });

  it('keeps an unknown feature visible when another one is interpreted', () => {
    const result = ask('dog', ['purring', 'growling']);
    expect(result.interpretation!.ruleCode).toBe('growl-warning');
    expect(result.parsed.unknown).toEqual(['purring']);
  });

  it('any signal of a horse: the species has no data', () => {
    const every = seed.species.flatMap((s) => s.features.map((f) => f.code));
    for (const code of every) {
      expect(reasons('horse', [code])).toEqual({ outcome: 'no_species_data', reasons: ['no_species_data'] });
    }
    expect(reasons('horse', [], 'ржёт и бьёт копытом').outcome).toBe('no_species_data');
  });
});

describe('free text', () => {
  it('adds features and shows what was and was not recognized', () => {
    const { parsed, interpretation } = ask('cat', [], 'Мурка МУРЛЫЧЕТ у ветеринара!');
    expect(parsed.signals).toMatchObject([{ code: 'purring' }]);
    expect(parsed.context).toMatchObject([{ code: 'at-vet' }]);
    expect(parsed.text).toMatchObject({
      recognized: [{ phrase: 'МУРЛЫЧЕТ' }, { phrase: 'у ветеринара' }],
      unrecognizedWords: ['Мурка'],
    });
    expect(interpretation!.ruleCode).toBe('purr-vet-stress');
  });

  it('treats ё and е as one letter and matches whole words only', () => {
    expect(ask('cat', [], 'трётся').parsed.signals).toEqual(ask('cat', [], 'трется').parsed.signals);
    expect(ask('cat', [], 'перешипит').parsed.signals).toEqual([]);
  });

  it('changes nothing when no words are recognized', () => {
    const { parsed, ...rest } = ask('cat', ['purring'], 'какой-то непонятный текст');
    const { parsed: parsedWithoutText, ...restWithoutText } = ask('cat', ['purring']);
    expect(rest).toEqual(restWithoutText);
    expect({ ...parsed, text: null }).toEqual(parsedWithoutText);
  });

  it('does not read a negated signal as a signal', () => {
    const { parsed } = ask('cat', [], 'не шипит, мурлычет');
    expect(parsed.signals).toMatchObject([{ code: 'purring' }]);
    expect(parsed.text!.negated).toMatchObject([{ code: 'hissing', phrase: 'не шипит' }]);
  });

  it('prefers the form over the text and reports the conflict', () => {
    const { parsed, interpretation } = ask('cat', ['purring'], 'не мурлычет');
    expect(parsed.conflicts).toMatchObject([{ code: 'purring' }]);
    expect(interpretation!.ruleCode).toBe('purr-contentment');
  });
});

describe('only active data is used', () => {
  const purring = { features: ['purring', 'human-contact'] };
  const change = (edit: (cat: SpeciesKnowledge) => void) => {
    const cat = species('cat');
    edit(cat);
    return cat;
  };
  const rule = (cat: SpeciesKnowledge) => cat.rules.find((r) => r.code === 'purr-contentment')!;
  const feature = (cat: SpeciesKnowledge, code: string) => cat.features.find((f) => f.code === code)!;

  it.each<[string, (cat: SpeciesKnowledge) => void]>([
    ['the rule is revoked', (cat) => (rule(cat).status = 'revoked')],
    ['all its sources are revoked', (cat) => rule(cat).sources.forEach((s) => (s.status = 'revoked'))],
    ['its required feature is revoked', (cat) => (feature(cat, 'purring').status = 'revoked')],
  ])('a rule is not used when %s', (_name, edit) => {
    const result = interpret(change(edit), purring);
    expect(codes([...(result.interpretation ? [result.interpretation] : []), ...result.alternatives])).not.toContain(
      'purr-contentment',
    );
  });

  it('a revoked supporting feature leaves the rule working without it', () => {
    const cat = change((c) => (feature(c, 'human-contact').status = 'revoked'));
    expect(interpret(cat, { features: ['purring'] }).interpretation!.breakdown.featureMatch).toBe(1);
  });

  it('a revoked source lowers the evidence level and the ceiling', () => {
    const cat = change((c) => (rule(c).sources.find((s) => s.code === 'tavernier-2020')!.status = 'revoked'));
    const { interpretation } = interpret(cat, purring);
    expect(interpretation).toMatchObject({ evidenceLevel: 'C', confidence: 0.5, breakdown: { raw: 0.6, capped: true } });
    expect(codes(interpretation!.sources.map((s) => ({ ruleCode: s.code })))).toEqual(['vliegenthart-2025']);
  });

  it('an unverified source does not raise the evidence level', () => {
    const withSource = (verification: 'verified' | 'unverified') =>
      interpret(
        change((c) => rule(c).sources.push({ ...rule(c).sources[0], code: 'new', evidenceLevel: 'A', verification })),
        purring,
      ).interpretation!.evidenceLevel;
    expect(withSource('unverified')).toBe('B');
    expect(withSource('verified')).toBe('A');
  });
});

describe('bonus for curator sources', () => {
  /** Кошка, у правила которой count новых источников. */
  const withSources = (count: number, source: Partial<SpeciesKnowledge['rules'][0]['sources'][0]> = {}) => {
    const cat = species('cat');
    const { sources } = cat.rules.find((r) => r.code === 'purr-contentment')!;
    const [original] = sources;
    for (let i = 1; i <= count; i++) sources.push({ ...original, code: `cur-${i}`, origin: 'curator', ...source });
    return interpret(cat, { features: ['purring', 'human-contact'] }).interpretation!;
  };

  it.each([
    [0, 0, 0.6],
    [1, 0.05, 0.65],
    [2, 0.1, 0.7],
    [3, 0.15, 0.75],
    [10, 0.15, 0.75],
  ])('%i verified sources add %f', (count, sourceBonus, sourceStrength) => {
    const { breakdown } = withSources(count, { evidenceLevel: 'A' });
    expect(breakdown).toMatchObject({ baseWeight: 0.6, sourceBonus, sourceStrength, raw: sourceStrength });
    expect(breakdown.bonusSources).toHaveLength(count);
  });

  it.each([
    ['unverified', { verification: 'unverified' }],
    ['revoked', { status: 'revoked' }],
    ['seed', { origin: 'seed' }],
  ] as const)('%s sources add nothing', (_name, source) => {
    expect(withSources(3, source)).toMatchObject({ confidence: 0.6, breakdown: { sourceBonus: 0, bonusSources: [] } });
  });

  it('does not lift the confidence above the ceiling', () => {
    expect(withSources(3)).toMatchObject({
      evidenceLevel: 'B',
      confidence: 0.7,
      breakdown: { raw: 0.75, ceiling: 0.7, capped: true },
    });
  });
});

describe('guarantees', () => {
  it('confidence never exceeds the ceiling, even with the highest multiplier', () => {
    for (const { id } of seed.species) {
      const data = species(id);
      const max: RuleAdaptation = { multiplier: PARAMS.multiplier.max, events: [] };
      const boosted = new Map(data.rules.map((r) => [r.id, max]));
      for (const rule of data.rules) {
        const { interpretation, alternatives } = interpret(
          data,
          { features: rule.conditions.map((c) => c.feature) },
          boosted,
        );
        for (const c of [interpretation!, ...alternatives]) {
          expect(c.confidence).toBeLessThanOrEqual(PARAMS.confidenceCeiling[c.evidenceLevel]);
        }
      }
    }
  });

  it('the answer does not depend on the order of input and data', () => {
    const features = ['purring', 'at-vet', 'human-contact', 'hissing', 'tail-up'];
    const shuffled = species('cat');
    shuffled.rules.reverse();
    expect(interpret(shuffled, { features: [...features].reverse() })).toEqual(ask('cat', features));
    expect(ask('cat', features)).toEqual(ask('cat', features));
  });
});
