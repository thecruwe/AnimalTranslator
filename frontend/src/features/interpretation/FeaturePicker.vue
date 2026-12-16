<script setup lang="ts">
import Checkbox from 'primevue/checkbox';
import { computed } from 'vue';
import type { Feature } from '../knowledge';

const props = defineProps<{ title: string; hint: string; features: Feature[] }>();
const selected = defineModel<string[]>({ required: true });

const categories = computed(() => {
  const groups = new Map<string, Feature[]>();
  for (const feature of props.features) {
    groups.set(feature.category, [...(groups.get(feature.category) ?? []), feature]);
  }
  return groups;
});
</script>

<template>
  <section class="panel stack">
    <div>
      <h2>{{ title }}</h2>
      <p class="small muted">{{ hint }}</p>
    </div>
    <div class="categories">
      <fieldset v-for="[category, items] in categories" :key="category">
        <legend>{{ category }}</legend>
        <label v-for="feature in items" :key="feature.code">
          <Checkbox v-model="selected" :value="feature.code" />
          <span>{{ feature.label }}</span>
        </label>
      </fieldset>
    </div>
  </section>
</template>

<style scoped>
.categories {
  columns: 17rem;
  column-gap: 1.5rem;
}

fieldset {
  break-inside: avoid;
  padding-bottom: 0.75rem;
}

legend {
  padding: 0;
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--muted);
}

legend::first-letter {
  text-transform: uppercase;
}

label {
  display: flex;
  gap: 0.625rem;
  padding: 0.375rem 0;
  cursor: pointer;
}

label :deep(.p-checkbox) {
  flex-shrink: 0;
  margin-top: 0.125rem;
}
</style>
