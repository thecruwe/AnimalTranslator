import { getJson } from '../../../../infra/api/http';
import type { Species, SpeciesCatalog } from '../../domain/types';

export const fetchSpecies = () => getJson<Species[]>('/species');

export const fetchCatalog = (speciesId: string) =>
  getJson<SpeciesCatalog>(`/species/${encodeURIComponent(speciesId)}`);
