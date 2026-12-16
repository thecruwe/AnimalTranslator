// Публичный API области knowledge (виды, признаки, источники). Другие области импортируют только этот файл.
export { fetchCatalog, fetchSpecies } from './api';
export { EVIDENCE_LEVELS, originalLang } from './evidence';
export { default as SourceCard } from './SourceCard.vue';
export { default as SpeciesChips } from './SpeciesChips.vue';
export { default as SpeciesIcon } from './SpeciesIcon.vue';
export type * from './types';
