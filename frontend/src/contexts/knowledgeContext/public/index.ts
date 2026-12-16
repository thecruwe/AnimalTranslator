// Публичный API контекста knowledge (виды, признаки, источники). Снаружи импортируют только этот файл.
export { fetchCatalog, fetchSpecies } from '../application/services/species';
export { originalLang } from '../application/utils/originalLang';
export { EVIDENCE_LEVELS } from '../domain/constants';
export { default as SourceCard } from '../components/SourceCard/index.vue';
export { default as SpeciesChips } from '../components/SpeciesChips/index.vue';
export { default as SpeciesIcon } from '../components/SpeciesIcon/index.vue';
export type * from '../domain/types';
