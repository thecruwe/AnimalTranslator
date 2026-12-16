<script setup lang="ts">
import { computed } from 'vue';
import { formatConfidence, formatNumber } from '../../shared/format';
import { GRADES } from './grades';
import type { Candidate } from './types';

const props = defineProps<{ candidate: Candidate; threshold: number }>();

const breakdown = computed(() => props.candidate.breakdown);
const percent = (value: number) => `${value * 100}%`;
</script>

<template>
  <section>
    <p class="value">
      <strong class="num">{{ formatConfidence(candidate.confidence) }}</strong>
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

.scale {
  position: relative;
  margin-block: 0.625rem 0.375rem;
}

.track {
  position: relative;
  height: 0.875rem;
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
  background: repeating-linear-gradient(135deg, #766c8d 0 2px, #f3f0f7 2px 6px);
}

.mark {
  position: absolute;
  top: -3px;
  bottom: -3px;
  width: 2px;
  margin-left: -1px;
  background: var(--muted);
  /* Светлая кайма отделяет отметку от заполненной части */
  box-shadow: 0 0 0 1px #fff;
}

.mark.ceiling {
  background: var(--ink);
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
