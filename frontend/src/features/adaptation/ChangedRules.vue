<script setup lang="ts">
import { formatNumber, plural } from '../../shared/format';
import type { ChangedRule, Params } from './types';

defineProps<{ rules: ChangedRule[]; speciesNames: Record<string, string>; limits: Params['multiplier'] }>();
</script>

<template>
  <section class="panel stack">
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
      </li>
    </ul>
    <p class="small muted">Множитель не выходит за границы от {{ limits.min }} до {{ limits.max }}.</p>
  </section>
</template>

<style scoped>
li {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 1rem;
  padding-block: 0.625rem;
  border-top: 1px solid var(--line);
  overflow-wrap: anywhere;
}

li > strong {
  flex-shrink: 0;
}

strong {
  color: var(--adapted);
  font-size: 1.125rem;
}
</style>
