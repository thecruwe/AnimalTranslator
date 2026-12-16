<script setup lang="ts">
import { SpeciesIcon, type Species } from '../knowledge';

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
  gap: 0.875rem;
  padding: 0.875rem 1rem;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 10px;
  cursor: pointer;
  transition:
    background-color 150ms,
    border-color 150ms;
}

.option:hover {
  border-color: var(--primary);
}

.option:has(:checked) {
  border-color: var(--primary);
  background: var(--primary-soft);
  box-shadow: inset 0 0 0 1px var(--primary);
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
  flex-shrink: 0;
  color: var(--primary);
}

.text {
  display: grid;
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
    gap: 0.375rem;
    padding: 0.75rem;
  }
}
</style>
