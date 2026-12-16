import { getJson } from '../../shared/api/http';
import type { Species, SpeciesCatalog } from './types';

export const fetchSpecies = () => getJson<Species[]>('/species');

export const fetchCatalog = (speciesId: string) =>
  getJson<SpeciesCatalog>(`/species/${encodeURIComponent(speciesId)}`);
