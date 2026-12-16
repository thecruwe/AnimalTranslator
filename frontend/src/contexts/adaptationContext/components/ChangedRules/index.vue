<script setup lang="ts">
import { formatNumber, plural } from '../../../../utils/format';
import type { ChangedRule, Params } from '../../domain/types';

const props = defineProps<{ rules: ChangedRule[]; speciesNames: Record<string, string>; limits: Params['multiplier'] }>();

/** Место множителя на шкале от нижней границы до верхней, в процентах. */
const position = (value: number) => ((value - props.limits.min) / (props.limits.max - props.limits.min)) * 100;

/** Полоса идёт от 1 — исходного значения — вправо или влево. */
function barStyle(multiplier: number) {
  const [from, to] = [position(1), position(multiplier)].sort((a, b) => a - b) as [number, number];
  return { left: `${from}%`, width: `${to - from}%` };
}
</script>

<template>
  <section class="panel stack changed" :class="{ some: rules.length > 0 }">
    <h2>Что изменили отзывы</h2>
    <p v-if="rules.length === 0" class="muted">
      Отзывов пока нет, все множители равны 1. Оцените трактовку на экране результата, и правило появится здесь.
    </p>
    <ul v-else>
      <li v-for="item in rules" :key="item.ruleId">
        <div>
          <p>{{ item.rule?.interpretation }}</p>
          <p class="small muted">
            {{ speciesNames[item.speciesId] }},
            {{ plural(item.feedbackCount, ['отзыв', 'отзыва', 'отзывов']) }}
          </p>
        </div>
        <strong class="num">×{{ formatNumber(item.multiplier) }}</strong>
        <div class="scale" aria-hidden="true">
          <div class="bar" :style="barStyle(item.multiplier)" />
          <div class="origin" :style="{ left: `${position(1)}%` }" />
        </div>
      </li>
    </ul>
    <p class="small muted">
      <template v-if="rules.length > 0">Отметка на шкале — исходное значение 1. </template>Множитель не выходит за
      границы от {{ limits.min }} до {{ limits.max }}.
    </p>
  </section>
</template>

<style scoped>
.some {
  background: var(--adapted-soft);
}

ul {
  display: grid;
  gap: 1.25rem;
}

li {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: start;
  gap: 0.5rem 1rem;
  overflow-wrap: anywhere;
}

strong {
  color: var(--adapted);
  font-size: 1.75rem;
  font-weight: 600;
  line-height: 1.1;
}

.scale {
  position: relative;
  grid-column: 1 / -1;
  height: 0.5rem;
  border-radius: 999px;
  background: #ecd9b4;
}

.bar,
.origin {
  position: absolute;
  inset-block: 0;
}

.bar {
  background: var(--adapted);
}

.origin {
  inset-block: -3px;
  width: 2px;
  margin-left: -1px;
  background: var(--ink);
}
</style>
