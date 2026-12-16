// Публичный API области knowledge (виды, признаки, источники). Снаружи импортируют только этот файл.
export { fetchCatalog, fetchSpecies } from './api/species';
export { EVIDENCE_LEVELS, originalLang } from './lib/evidence';
export { default as SourceCard } from './ui/SourceCard.vue';
export { default as SpeciesChips } from './ui/SpeciesChips.vue';
export { default as SpeciesIcon } from './ui/SpeciesIcon.vue';
export type * from './model/types';
