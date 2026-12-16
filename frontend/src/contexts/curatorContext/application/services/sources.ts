import { getJson, postJson } from '../../../../infra/api/http';
import type { CuratorSource, NewCuratorSource } from '../../domain/types';

export const fetchCuratorSources = () => getJson<CuratorSource[]>('/curator/sources');

export const addCuratorSource = (body: NewCuratorSource) =>
  postJson<{ batchId: string; eventId: string }>('/curator/sources', body);

export const revokeCuratorSource = (batchId: string) =>
  postJson<{ eventId: string }>(`/curator/sources/${batchId}/revoke`);
