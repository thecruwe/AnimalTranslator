import { getJson, postJson } from '../../../../infra/api/http';
import type { FeedbackResult, Interpretation, SignalInput, Verdict } from '../../domain/types';

export const interpretSignal = (speciesId: string, input: SignalInput) =>
  postJson<Interpretation>('/interpretations', { speciesId, ...input });

export const fetchInterpretation = (id: string) =>
  getJson<Interpretation>(`/interpretations/${encodeURIComponent(id)}`);

export const sendFeedback = (
  interpretationId: string,
  body: { ruleId: string; verdict: Verdict; reason?: string },
) => postJson<FeedbackResult>(`/interpretations/${interpretationId}/feedback`, body);
