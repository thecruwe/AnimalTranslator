<script setup lang="ts">
import { computed } from 'vue';
import type { FeatureRef, Interpretation } from './types';

const props = defineProps<{ result: Interpretation }>();

const groups = computed(() => [
  { title: 'Сигнал', color: 'mint', features: props.result.parsed.signals, empty: 'Не распознан' },
  { title: 'Контекст', color: 'sky', features: props.result.parsed.context, empty: 'Не указан' },
]);

/** Фраза, по которой признак нашли в тексте. У отмеченного в форме её нет. */
function phraseOf({ code }: FeatureRef) {
  if (props.result.input.features.includes(code)) return undefined;
  return props.result.parsed.text?.recognized.find((f) => f.code === code)?.phrase;
}

/** Союзы, предлоги и частицы: их пользователь не считает признаками. «Не» и «без» показываем, они меняют смысл. */
const FUNCTION_WORDS = new Set(
  'а бы в во да для до же за и из или к ко как когда ли на но ну о об от по под при просто с со то у уж уже что чтобы это'.split(' '),
);
const unrecognized = computed(() =>
  (props.result.parsed.text?.unrecognizedWords ?? []).filter((word) => !FUNCTION_WORDS.has(word.toLowerCase())),
);

const labels = (features: FeatureRef[]) => features.map((f) => `«${f.label}»`).join(', ');
</script>

<template>
  <section class="entered" aria-label="Что вы ввели">
    <div v-for="{ title, color, features, empty } in groups" :key="title" class="tile" :style="{ background: `var(--${color})` }">
      <h2>{{ title }}</h2>
      <ul v-if="features.length > 0">
        <li v-for="feature in features" :key="feature.code">
          {{ feature.label }}
          <span v-if="phraseOf(feature)" class="small muted">(из текста: «{{ phraseOf(feature) }}»)</span>
        </li>
      </ul>
      <p v-else class="muted">{{ empty }}</p>
    </div>

    <div v-if="result.input.text" class="tile text">
      <h2>Текст</h2>
      <p>«{{ result.input.text }}»</p>
      <template v-if="result.parsed.text">
        <p v-if="result.parsed.text.negated.length > 0" class="small">
          Понято как отрицание: {{ labels(result.parsed.text.negated) }}
        </p>
        <p v-if="result.parsed.conflicts.length > 0" class="small conflict">
          Отмечено в форме, но отрицается в тексте: {{ labels(result.parsed.conflicts) }}. Учтено отмеченное в форме.
        </p>
        <p v-if="unrecognized.length > 0" class="small muted">
          Не распознано и не учтено: {{ unrecognized.join(', ') }}
        </p>
      </template>
    </div>
  </section>
</template>

<style scoped>
.entered {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr));
  gap: 0.75rem;
}

.tile {
  padding: 1rem 1.25rem;
  border-radius: 1.25rem;
}

h2 {
  margin-bottom: 0.25rem;
  font-size: 1.0625rem;
}

.text {
  background: var(--rose);
  overflow-wrap: anywhere;
}

.conflict {
  font-weight: 600;
}

/* Три плашки в ряд не помещаются: текст занимает свой ряд целиком */
@media (max-width: 54rem) {
  .text {
    grid-column: 1 / -1;
  }
}

/* На телефоне плашки сжаты, чтобы таблица сравнения была ближе к ответу: название слева, значения справа */
@media (max-width: 36rem) {
  .entered {
    gap: 0.375rem;
  }

  .tile {
    display: grid;
    grid-template-columns: 5rem minmax(0, 1fr);
    column-gap: 0.5rem;
    padding: 0.5rem 1rem;
    border-radius: 1rem;
    font-size: 0.875rem;
  }

  h2 {
    margin: 0;
    font-size: inherit;
    line-height: inherit;
  }

  .tile > :not(h2) {
    grid-column: 2;
  }
}
</style>
