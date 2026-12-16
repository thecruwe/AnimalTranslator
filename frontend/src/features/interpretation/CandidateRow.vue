<script setup lang="ts">
import { formatConfidence } from '../../shared/format';
import type { Params } from '../adaptation';
import CandidateDetails from './CandidateDetails.vue';
import ConfidenceScale from './ConfidenceScale.vue';
import { GRADES } from './grades';
import type { Candidate, FeedbackResult } from './types';

/** Альтернатива в списке: строка для сравнения, подробности по нажатию. */
defineProps<{
  candidate: Candidate;
  contextCount: number;
  interpretationId: string;
  speciesId: string;
  params: Params;
  repeating: boolean;
  repeatError: string;
  feedback?: FeedbackResult;
}>();
defineEmits<{ repeat: [] }>();
</script>

<template>
  <details class="panel">
    <summary>
      <h3 class="name">{{ candidate.interpretation }}</h3>
      <span class="value when-closed">
        <strong class="num">{{ formatConfidence(candidate.confidence) }}</strong>
        <span class="small">{{ GRADES[candidate.grade] }}</span>
      </span>
      <span class="track when-closed"><span class="fill" :style="{ width: `${candidate.confidence * 100}%` }" /></span>
      <span class="small more when-closed">Почему так</span>
      <span class="small more when-open">Свернуть</span>
    </summary>
    <div class="body">
      <ConfidenceScale :candidate="candidate" :threshold="params.insufficientDataThreshold" />
      <CandidateDetails
        :candidate="candidate"
        :context-count="contextCount"
        :interpretation-id="interpretationId"
        :species-id="speciesId"
        :params="params"
        :repeating="repeating"
        :repeat-error="repeatError"
        :feedback="feedback"
        heading="h4"
        @repeat="$emit('repeat')"
      />
    </div>
  </details>
</template>

<style scoped>
summary {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: baseline;
  gap: 0.5rem 1rem;
  list-style: none;
  cursor: pointer;
}

summary::-webkit-details-marker {
  display: none;
}

.name {
  font-size: 1rem;
  line-height: 1.4;
  text-wrap: wrap;
  font-weight: 600;
}

.value {
  display: grid;
  justify-items: end;
  line-height: 1.2;
}

.num {
  font-size: 1.5rem;
  font-weight: 600;
}

.track {
  grid-column: 1 / -1;
  height: 0.5rem;
  overflow: hidden;
  border-radius: 999px;
  background: var(--track);
}

.fill {
  display: block;
  height: 100%;
  background: var(--primary);
}

.more {
  color: var(--primary);
  text-decoration: underline;
  text-underline-offset: 0.2em;
}

/* В раскрытом виде число и шкала есть в подробностях */
[open] .when-closed,
details:not([open]) .when-open {
  display: none;
}

.body :deep(.value strong) {
  font-size: 1.75rem;
}

.body {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1.75rem;
  padding-top: 0.5rem;
}
</style>
