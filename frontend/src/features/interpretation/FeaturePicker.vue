<script setup lang="ts">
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
        <div class="chips">
          <label v-for="feature in items" :key="feature.code">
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

.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

label {
  position: relative;
  display: flex;
  align-items: center;
  min-height: 2.75rem;
  padding: 0.5rem 1rem;
  background: #fff;
  border: 1px solid #85828f;
  border-radius: 1.375rem;
  line-height: 1.3;
  cursor: pointer;
  transition:
    background-color 150ms ease-out,
    color 150ms ease-out;
}

label:hover {
  border-color: var(--ink);
}

label:has(:checked) {
  background: var(--ink);
  border-color: var(--ink);
  color: #fff;
}

label:has(:focus-visible) {
  outline: 2px solid var(--primary);
  outline-offset: 2px;
}

/* Чекбокс остаётся для клавиатуры и скринридера. Выбор показывает заливка: значок менял бы ширину и сдвигал соседей */
input {
  position: absolute;
  opacity: 0;
}

/* В режиме высокой контрастности Windows заливку задаёт система: без этого выбранное не отличить */
@media (forced-colors: active) {
  label:has(:checked) {
    forced-color-adjust: none;
    background: SelectedItem;
    color: SelectedItemText;
  }
}
</style>
