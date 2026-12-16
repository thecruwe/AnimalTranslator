<script setup lang="ts">
import type { FeatureRef, IncompleteRule } from '../../domain/types';

defineProps<{ rules: IncompleteRule[] }>();

const labels = (features: FeatureRef[]) => features.map((f) => `«${f.label}»`).join(', ');
</script>

<template>
  <section class="panel stack">
    <h2>Каких признаков не хватило</h2>
    <p class="prose muted">
      Эти правила совпали частично. Если недостающее вы тоже заметили, добавьте его к сигналу: ответ может
      измениться.
    </p>
    <ul>
      <li v-for="rule in rules" :key="rule.ruleCode">
        <span>Есть {{ labels(rule.matched) }}</span>
        <strong>Не хватает: {{ labels(rule.missing) }}</strong>
      </li>
    </ul>
  </section>
</template>

<style scoped>
li {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr));
  gap: 0.125rem 1.5rem;
  padding-block: 0.625rem;
  border-top: 1px solid var(--line);
}

strong {
  font-weight: 600;
}
</style>
