<script setup lang="ts">
import Button from 'primevue/button';
import { computed } from 'vue';
import type { Interpretation } from './types';

const props = defineProps<{ result: Interpretation }>();
defineEmits<{ edit: [] }>();

// Недостающие обязательные признаки показывает отдельный блок IncompleteRules
const reasons = computed(() => props.result.reasons.filter((r) => r.code !== 'missing_required'));
</script>

<template>
  <section v-if="result.outcome === 'no_species_data'" class="panel empty">
    <i class="pi pi-database" aria-hidden="true" />
    <div class="stack">
      <h2>По этому виду данных нет</h2>
      <p>{{ result.reasons[0]?.message }} Трактовать сигнал не по чему, что бы вы ни ввели.</p>
      <p class="muted">
        Чего не хватает: признаков и правил этого вида, подтверждённых источниками. Правила других видов приложение
        не подставляет: у разных животных один и тот же сигнал может значить разное.
      </p>
      <div><Button label="Выбрать другое животное" @click="$emit('edit')" /></div>
    </div>
  </section>

  <section v-else class="panel empty">
    <i class="pi pi-question-circle" aria-hidden="true" />
    <div class="stack">
      <h2>Недостаточно данных для трактовки</h2>
      <ul v-if="reasons.length > 0" class="stack">
        <li v-for="reason in reasons" :key="reason.message">{{ reason.message }}</li>
      </ul>
      <p v-else>Признаки распознаны, но ни у одного правила не набралось всех обязательных. Чего не хватило — ниже.</p>
      <p class="muted">Приложение не угадывает: без опоры на источник трактовки не будет.</p>
      <div><Button label="Дополнить сигнал" @click="$emit('edit')" /></div>
    </div>
  </section>
</template>

<style scoped>
.empty {
  display: flex;
  gap: 1.25rem;
  padding: 1.75rem;
}

.empty > .stack {
  max-width: 65ch;
}

i {
  margin-top: 0.125rem;
  font-size: 1.5rem;
  color: var(--primary);
}

@media (max-width: 40rem) {
  .empty {
    flex-direction: column;
    gap: 0.75rem;
    padding: 1.25rem 1rem;
  }
}
</style>
