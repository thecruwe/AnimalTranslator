<script setup lang="ts">
import { computed, useId } from 'vue';
import { formatConfidence, formatNumber, plural } from '../../../../utils/format';
import { GRADES } from '../../domain/constants';
import type { Candidate } from '../../domain/types';
import ScaleBar from '../ScaleBar/index.vue';

/** Одна трактовка в таблице сравнения. На узком экране — карточка. */
const props = defineProps<{
  candidate: Candidate;
  main: boolean;
  contextCount: number;
  threshold: number;
  /** Раскрыты ли подробности. Их строку рисует таблица */
  open: boolean;
  detailsId: string;
}>();
defineEmits<{ toggle: [] }>();

const id = useId();

const knownContext = computed(() => props.contextCount - props.candidate.unaccountedContext.length);
const contextText = computed(() => {
  if (props.contextCount === 0) return 'не указан';
  if (knownContext.value === props.contextCount) return 'да';
  return knownContext.value === 0 ? 'нет' : 'частично';
});

const feedbackCount = computed(
  () => props.candidate.adaptationEvents.filter((e) => e.type === 'feedback_applied').length,
);
</script>

<template>
  <tr role="row" class="candidate" :class="{ main: main }">
    <th :id="id" role="rowheader" scope="row">
      <span v-if="main" class="small">Основная</span>
      <h3>{{ candidate.interpretation }}</h3>
      <button
        type="button"
        class="small toggle"
        :aria-expanded="open"
        :aria-controls="detailsId"
        :aria-describedby="id"
        @click="$emit('toggle')"
      >
        {{ open ? 'Свернуть' : 'Расчёт и источники' }}
      </button>
    </th>
    <td role="cell" class="confidence">
      <strong class="num">{{ formatConfidence(candidate.confidence) }}</strong>
      <span class="small">{{ GRADES[candidate.grade] }}</span>
      <ScaleBar
        class="bar"
        :value="candidate.confidence"
        :threshold="threshold"
        :ceiling="candidate.breakdown.ceiling"
      />
    </td>
    <td role="cell">
      <span class="small muted label" aria-hidden="true">Уровень источника</span>
      <strong>{{ candidate.evidenceLevel }}</strong>, потолок {{ formatNumber(candidate.breakdown.ceiling) }}
      <span class="small muted extra">{{ plural(candidate.sources.length, ['источник', 'источника', 'источников']) }}</span>
    </td>
    <td role="cell">
      <span class="small muted label" aria-hidden="true">Совпало признаков</span>
      {{ candidate.matched.length }} из {{ candidate.matched.length + candidate.missingSupporting.length }}
    </td>
    <td role="cell">
      <span class="small muted label" aria-hidden="true">Контекст учтён?</span>
      {{ contextText }}
      <span v-if="contextCount > 0" class="small muted extra">{{ knownContext }} из {{ contextCount }}</span>
    </td>
    <td role="cell">
      <span class="small muted label" aria-hidden="true">Отзывы</span>
      <template v-if="feedbackCount > 0">
        <strong class="adapted num">×{{ formatNumber(candidate.breakdown.multiplier) }}</strong>
        <span class="small muted extra">{{ plural(feedbackCount, ['отзыв', 'отзыва', 'отзывов']) }}</span>
      </template>
      <template v-else>нет</template>
    </td>
  </tr>
</template>

<style scoped>
.candidate {
  position: relative;
  border-top: 1px solid var(--line);
}

.main {
  --track: #fff;

  background: var(--lilac);
}

th,
td {
  padding: 1rem 0.75rem;
  text-align: left;
  vertical-align: top;
  font-weight: 400;
  overflow-wrap: anywhere;
}

th:first-child {
  padding-left: 1.5rem;
}

td:last-child {
  padding-right: 1.5rem;
}

h3 {
  font-size: 1rem;
  line-height: 1.4;
  text-wrap: wrap;
}

strong {
  font-weight: 600;
}

.toggle {
  margin-top: 0.375rem;
  padding: 0;
  border: 0;
  background: none;
  color: var(--primary);
  font-family: inherit;
  text-decoration: underline;
  text-underline-offset: 0.2em;
  cursor: pointer;
}

/* Нажать можно на всю строку */
.toggle::after {
  position: absolute;
  inset: 0;
  content: '';
}

.toggle:focus-visible {
  outline: none;
}

.toggle:focus-visible::after {
  outline: 2px solid var(--primary);
  outline-offset: -3px;
  border-radius: 0.75rem;
}

.confidence .num {
  margin-right: 0.5rem;
  font-size: 1.5rem;
  line-height: 1.1;
}

.bar {
  --scale-height: 0.5rem;

  margin-top: 0.5rem;
}

.extra {
  display: block;
}

.label {
  display: none;
}

.adapted {
  color: var(--adapted);
}

/* У всех карточек одни и те же поля на одних местах */
@media (max-width: 60rem) {
  .candidate {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 0.75rem 1rem;
    padding: 1rem;
    border: 0;
    border-radius: 1.25rem;
  }

  .candidate:not(.main) {
    background: var(--card);
  }

  .candidate:not(:first-child) {
    margin-top: 0.75rem;
  }

  .candidate > th,
  .candidate > td {
    padding: 0;
  }

  .candidate > th,
  .confidence {
    grid-column: 1 / -1;
  }

  .label {
    display: block;
  }

  .toggle {
    min-height: 1.5rem;
  }
}
</style>
