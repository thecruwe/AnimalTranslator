<script setup lang="ts">
import { computed } from 'vue';
import { formatNumber } from '../../shared/format';
import type { Candidate } from './types';

const props = defineProps<{ candidate: Candidate; threshold: number }>();

const GRADES = { high: 'высокая', medium: 'средняя', low: 'низкая' };

const breakdown = computed(() => props.candidate.breakdown);
const percent = (value: number) => `${value * 100}%`;
</script>

<template>
  <section>
    <p class="value">
      <strong class="num">{{ formatNumber(candidate.confidence) }}</strong>
      <span>уверенность {{ GRADES[candidate.grade] }}</span>
    </p>

    <!-- Шкала от 0 до 1 у всех карточек одна: длины полос можно сравнивать -->
    <div class="scale" aria-hidden="true">
      <div class="track">
        <div class="beyond" :style="{ left: percent(breakdown.ceiling) }" />
        <div class="fill" :style="{ width: percent(candidate.confidence) }" />
      </div>
      <div class="mark" :style="{ left: percent(threshold) }" />
      <div class="mark ceiling" :style="{ left: percent(breakdown.ceiling) }" />
    </div>
    <p class="legend small muted num">
      <span>порог {{ formatNumber(threshold) }}</span>
      <span>потолок уровня {{ candidate.evidenceLevel }}: {{ formatNumber(breakdown.ceiling) }}</span>
    </p>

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
  font-size: 1.75rem;
  line-height: 1.1;
}

.scale {
  position: relative;
  margin-block: 0.625rem 0.375rem;
}

.track {
  position: relative;
  height: 0.625rem;
  overflow: hidden;
  border-radius: 999px;
  background: var(--track);
}

.fill {
  position: absolute;
  inset: 0 auto 0 0;
  background: var(--primary);
}

/* Выше потолка уверенность подняться не может */
.beyond {
  position: absolute;
  inset: 0 0 0 auto;
  background: repeating-linear-gradient(135deg, #b4c3bd 0 2px, #eef3f1 2px 6px);
}

.mark {
  position: absolute;
  top: -3px;
  bottom: -3px;
  width: 2px;
  margin-left: -1px;
  background: var(--muted);
  /* Светлая кайма отделяет отметку от заполненной части */
  box-shadow: 0 0 0 1px var(--card);
}

.mark.ceiling {
  background: var(--ink);
}

.legend {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  column-gap: 1rem;
}

.capped {
  margin-top: 0.5rem;
  font-weight: 600;
}
</style>
