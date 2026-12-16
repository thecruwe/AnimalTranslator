<script setup lang="ts">
import { computed } from 'vue';
import type { Feature } from '@/contexts/knowledgeContext/public';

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
        <div class="chips">
          <label v-for="feature in items" :key="feature.code" class="chip">
            <input v-model="selected" type="checkbox" :value="feature.code" />
            <span>{{ feature.label }}</span>
          </label>
        </div>
      </fieldset>
    </div>
  </section>
</template>

<style scoped>
.categories {
  columns: 20rem;
  column-gap: 1.5rem;
}

fieldset {
  break-inside: avoid;
  padding-bottom: 1rem;
}

legend {
  padding: 0 0 0.375rem;
  font-size: 0.875rem;
  color: var(--muted);
}

legend::first-letter {
  text-transform: uppercase;
}

</style>
