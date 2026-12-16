import { getJson, postJson } from '../../../../infra/api/http';
import { JOURNAL_LIMIT } from '../../domain/constants';
import type { ChangedRule, JournalEvent, Params, ResetResult } from '../../domain/types';

export const fetchParams = () => getJson<Params>('/params');

export const fetchChangedRules = () => getJson<ChangedRule[]>('/adaptation/multipliers');

export function fetchEvents(speciesId: string | null) {
  const query = new URLSearchParams({ limit: String(JOURNAL_LIMIT) });
  if (speciesId) query.set('speciesId', speciesId);
  return getJson<JournalEvent[]>(`/adaptation/events?${query}`);
}

/** Без speciesId — полный сброс. */
export const resetAdaptation = (speciesId: string | null) =>
  postJson<ResetResult>('/adaptation/reset', speciesId ? { scope: 'species', speciesId } : { scope: 'all' });
