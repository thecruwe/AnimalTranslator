import { getJson, postJson } from '../../shared/api/http';
import type { ChangedRule, CuratorSource, JournalEvent, NewCuratorSource, Params, ResetResult } from './types';

/** Больше API за один раз не отдаёт. */
export const JOURNAL_LIMIT = 500;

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

export const fetchCuratorSources = () => getJson<CuratorSource[]>('/curator/sources');

export const addCuratorSource = (body: NewCuratorSource) =>
  postJson<{ batchId: string; eventId: string }>('/curator/sources', body);

export const revokeCuratorSource = (batchId: string) =>
  postJson<{ eventId: string }>(`/curator/sources/${batchId}/revoke`);
