<script setup lang="ts">
import { SpeciesIcon, type Species } from '@/contexts/knowledgeContext/public';

defineProps<{ species: Species[] }>();
const selected = defineModel<string | null>({ required: true });
</script>

<template>
  <fieldset class="picker" aria-label="Животное">
    <label v-for="s in species" :key="s.id" class="option">
      <input v-model="selected" type="radio" name="species" :value="s.id" />
      <SpeciesIcon :species-id="s.id" class="icon" />
      <span class="text">
        <strong>{{ s.name }}</strong>
        <i class="small muted" lang="la">{{ s.latinName }}</i>
        <span v-if="s.ruleCount === 0" class="small">Данных пока нет</span>
      </span>
    </label>
  </fieldset>
</template>

<style scoped>
.picker {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.75rem;
}

.option {
  position: relative;
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 0.875rem 1.25rem;
  background: var(--lilac);
  border-radius: 1.5rem;
  cursor: pointer;
  transition:
    background-color 200ms ease-out,
    color 200ms ease-out;
}

.option:hover {
  background: color-mix(in srgb, var(--lilac), var(--primary) 12%);
}

.option:has(:checked) {
  background: var(--ink);
  color: #fff;
}

.option:has(:checked) .muted {
  color: inherit;
}

.option:has(:focus-visible) {
  outline: 2px solid var(--primary);
  outline-offset: 2px;
}

/* Радиокнопка остаётся для клавиатуры и скринридера, выбор показывает сама карточка */
input {
  position: absolute;
  opacity: 0;
}

.icon {
  width: 6rem;
  height: 6rem;
  stroke-width: 1.5;
}

.text {
  display: grid;
  overflow-wrap: anywhere;
}

strong {
  font-size: 1.125rem;
  font-weight: 600;
}

@media (max-width: 60rem) {
  .picker {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 40rem) {
  .option {
    flex-direction: column;
    align-items: flex-start;
    gap: 0.25rem;
    padding: 0.75rem 0.875rem;
  }

  .icon {
    width: 4rem;
    height: 4rem;
  }
}
</style>
