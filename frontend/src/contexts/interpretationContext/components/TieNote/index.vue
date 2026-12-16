<script setup lang="ts">
import { formatConfidence } from '../../../../utils/format';
import type { Candidate } from '../../domain/types';
import { explainOrder } from './domain/explainOrder';

/** Данные не дают выбрать между основной трактовкой и равными ей: говорим об этом прямо и называем их. */
defineProps<{ main: Candidate; tied: Candidate[] }>();
</script>

<template>
  <div class="tie">
    <p>С такой же уверенностью, {{ formatConfidence(main.confidence) }}:</p>
    <p v-for="c in tied" :key="c.ruleId" class="equal">{{ c.interpretation }}</p>
    <p class="small">Данные не дают выбрать между ними. {{ explainOrder(main, tied[0]!) }}</p>
  </div>
</template>

<style scoped>
.tie {
  display: grid;
  gap: 0.25rem;
}

/* Равная трактовка не должна выглядеть второстепенной */
.equal {
  font-size: clamp(1.25rem, 1.1rem + 0.8vw, 1.625rem);
  font-weight: 600;
  line-height: 1.3;
}
</style>
