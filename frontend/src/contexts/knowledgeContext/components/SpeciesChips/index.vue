<script setup lang="ts">
import { useId } from 'vue';
import type { Species } from '../../domain/types';
import SpeciesIcon from '../SpeciesIcon/index.vue';

/** Выбор вида в одну строку. */
defineProps<{
  species: Species[];
  label: string;
  /** Подпись варианта «без вида». Не задана — такого варианта нет */
  allLabel?: string;
  /** Виды без правил видны, но выбрать их нельзя */
  needsRules?: boolean;
}>();
const selected = defineModel<string | null>({ required: true });
const name = useId();
</script>

<template>
  <fieldset class="chips" :aria-label="label">
    <label v-if="allLabel" class="chip">
      <input v-model="selected" type="radio" :name="name" :value="null" />
      <span>{{ allLabel }}</span>
    </label>
    <label v-for="s in species" :key="s.id" class="chip">
      <input v-model="selected" type="radio" :name="name" :value="s.id" :disabled="needsRules && s.ruleCount === 0" />
      <SpeciesIcon :species-id="s.id" class="icon" />
      <span>{{ s.name }}<template v-if="needsRules && s.ruleCount === 0">: правил пока нет</template></span>
    </label>
  </fieldset>
</template>

<style scoped>
.icon {
  flex-shrink: 0;
  width: 1.75rem;
  height: 1.75rem;
  margin-left: -0.25rem;
}
</style>
