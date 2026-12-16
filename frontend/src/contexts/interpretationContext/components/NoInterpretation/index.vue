<script setup lang="ts">
import Button from 'primevue/button';
import { computed } from 'vue';
import type { Interpretation } from '../../domain/types';
import ResultHero from '../ResultHero/index.vue';

const props = defineProps<{ result: Interpretation }>();
defineEmits<{ edit: [] }>();

// Недостающие обязательные признаки показывает отдельный блок IncompleteRules
const reasons = computed(() => props.result.reasons.filter((r) => r.code !== 'missing_required'));
</script>

<template>
  <ResultHero v-if="result.outcome === 'no_species_data'" :result="result" title="По этому виду данных нет">
    <p class="prose">{{ result.reasons[0]?.message }} Трактовать сигнал не по чему, что бы вы ни ввели.</p>
    <p class="prose muted">
      Чего не хватает: признаков и правил этого вида, подтверждённых источниками. Правила других видов приложение не
      подставляет: у разных животных один и тот же сигнал может значить разное.
    </p>
    <template #actions>
      <Button label="Выбрать другое животное" @click="$emit('edit')" />
    </template>
  </ResultHero>

  <ResultHero v-else :result="result" title="Недостаточно данных для трактовки">
    <ul v-if="reasons.length > 0" class="stack prose">
      <li v-for="reason in reasons" :key="reason.message">{{ reason.message }}</li>
    </ul>
    <p v-else class="prose">
      Признаки распознаны, но ни у одного правила не набралось всех обязательных. Чего не хватило — ниже.
    </p>
    <p class="prose muted">Приложение не угадывает: без опоры на источник трактовки не будет.</p>
    <slot />
    <template #actions>
      <Button label="Дополнить сигнал" @click="$emit('edit')" />
      <slot name="actions" />
    </template>
  </ResultHero>
</template>
