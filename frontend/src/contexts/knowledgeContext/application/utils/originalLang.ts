import type { RuleSource } from '../../domain/types';

/** Все исходные источники на английском. Язык источников куратора неизвестен. */
export const originalLang = (origin: RuleSource['origin']) => (origin === 'seed' ? 'en' : undefined);
