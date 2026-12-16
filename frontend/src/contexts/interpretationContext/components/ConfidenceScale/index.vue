<script setup lang="ts">
import { computed } from 'vue';
import { formatConfidence, formatNumber } from '../../../../utils/format';
import { GRADES } from '../../domain/constants';
import type { Candidate } from '../../domain/types';
import ScaleBar from '../ScaleBar/index.vue';

const props = defineProps<{ candidate: Candidate; threshold: number }>();

const breakdown = computed(() => props.candidate.breakdown);
const percent = (value: number) => `${value * 100}%`;
</script>

<template>
  <section>
    <p class="value">
      <strong class="num">{{ formatConfidence(candidate.confidence) }}</strong>
      <span>{{ GRADES[candidate.grade] }}</span>
    </p>

    <ScaleBar class="bar" :value="candidate.confidence" :threshold="threshold" :ceiling="breakdown.ceiling" />
    <!-- Каждая подпись начинается или кончается под своей отметкой -->
    <div class="legend small muted num">
      <p :style="{ marginLeft: percent(threshold) }">порог {{ formatNumber(threshold) }}: ниже ответа не даём</p>
      <p class="ceiling" :style="{ width: percent(breakdown.ceiling) }">
        потолок {{ formatNumber(breakdown.ceiling) }}: выше источники уровня {{ candidate.evidenceLevel }} не поднимают
      </p>
    </div>

    <p v-if="breakdown.capped" class="capped small">
      Уверенность упёрлась в потолок уровня {{ candidate.evidenceLevel }}. По множителям вышло
      {{ formatNumber(breakdown.raw) }}, но источники этого уровня не дают больше
      {{ formatNumber(breakdown.ceiling) }}.
    </p>
  </section>
</template>

<style scoped>
.value {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  column-gap: 0.5rem;
}

.value strong {
  font-size: 3.25rem;
  font-weight: 600;
  line-height: 1;
  letter-spacing: -0.03em;
}

.bar {
  margin-block: 0.625rem 0.375rem;
}

.legend {
  display: grid;
  gap: 0.25rem;
}

.legend p {
  margin-left: -1px;
  padding-left: 0.375rem;
  border-left: 2px solid var(--muted);
}

.legend .ceiling {
  padding: 0 0.375rem 0 0;
  border-left: 0;
  border-right: 2px solid var(--ink);
  text-align: right;
}

.capped {
  margin-top: 0.5rem;
  font-weight: 600;
}
</style>
