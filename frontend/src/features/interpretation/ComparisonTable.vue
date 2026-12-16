<script setup lang="ts">
import { ref, useId, watch } from 'vue';
import { formatConfidence, formatNumber, plural } from '../../shared/format';
import type { Params } from '../adaptation';
import CandidateDetails from './CandidateDetails.vue';
import { GRADES } from './grades';
import ScaleBar from './ScaleBar.vue';
import type { Candidate, FeedbackResult } from './types';

/** Трактовки строками с одинаковыми колонками: их сравнивают, не раскрывая подробностей. */
const props = defineProps<{
  candidates: Candidate[];
  /** Основная трактовка: её строка выделена */
  mainRuleId?: string;
  label: string;
  contextCount: number;
  interpretationId: string;
  speciesId: string;
  params: Params;
  feedback: FeedbackResult[];
  repeating: boolean;
  /** Правило, из отзыва на которое запустили повтор, и ошибка этого повтора */
  repeatedFrom: string | null;
  repeatError: string;
}>();
defineEmits<{ repeat: [ruleId: string] }>();

const id = useId();

// Раскрытые строки хранятся в записи истории: после возврата из журнала страница той же высоты и место не теряется
const STATE_KEY = `open-${props.label}`;
const open = ref<string[]>(window.history.state?.[STATE_KEY] ?? []);
watch(open, (ids) => window.history.replaceState({ ...window.history.state, [STATE_KEY]: [...ids] }, ''));

function toggle(ruleId: string) {
  open.value = open.value.includes(ruleId) ? open.value.filter((r) => r !== ruleId) : [...open.value, ruleId];
}

const knownContext = (c: Candidate) => props.contextCount - c.unaccountedContext.length;

function contextText(c: Candidate) {
  if (props.contextCount === 0) return 'не указан';
  if (knownContext(c) === props.contextCount) return 'да';
  return knownContext(c) === 0 ? 'нет' : 'частично';
}

const feedbackCount = (c: Candidate) => c.adaptationEvents.filter((e) => e.type === 'feedback_applied').length;
</script>

<template>
  <!-- Роли заданы явно: на узком экране строки становятся карточками, и без ролей браузер перестал бы считать это таблицей -->
  <table role="table" :aria-label="label">
    <thead role="rowgroup">
      <tr role="row" class="small">
        <th role="columnheader" scope="col">Трактовка</th>
        <th role="columnheader" scope="col">Уверенность</th>
        <th role="columnheader" scope="col">Уровень источника</th>
        <th role="columnheader" scope="col">Совпало признаков</th>
        <th role="columnheader" scope="col">Контекст учтён?</th>
        <th role="columnheader" scope="col">Отзывы</th>
      </tr>
    </thead>
    <tbody role="rowgroup">
      <template v-for="(c, i) in candidates" :key="c.ruleId">
        <tr role="row" class="candidate" :class="{ main: c.ruleId === mainRuleId }">
          <th :id="`${id}-${i}`" role="rowheader" scope="row">
            <span v-if="c.ruleId === mainRuleId" class="small">Основная</span>
            <h3>{{ c.interpretation }}</h3>
            <button
              type="button"
              class="small toggle"
              :aria-expanded="open.includes(c.ruleId)"
              :aria-controls="`${id}-${i}-details`"
              :aria-describedby="`${id}-${i}`"
              @click="toggle(c.ruleId)"
            >
              {{ open.includes(c.ruleId) ? 'Свернуть' : 'Расчёт и источники' }}
            </button>
          </th>
          <td role="cell" class="confidence">
            <strong class="num">{{ formatConfidence(c.confidence) }}</strong>
            <span class="small">{{ GRADES[c.grade] }}</span>
            <ScaleBar
              class="bar"
              :value="c.confidence"
              :threshold="params.insufficientDataThreshold"
              :ceiling="c.breakdown.ceiling"
            />
          </td>
          <td role="cell">
            <span class="small muted label" aria-hidden="true">Уровень источника</span>
            <strong>{{ c.evidenceLevel }}</strong>, потолок {{ formatNumber(c.breakdown.ceiling) }}
            <span class="small muted extra">{{ plural(c.sources.length, ['источник', 'источника', 'источников']) }}</span>
          </td>
          <td role="cell">
            <span class="small muted label" aria-hidden="true">Совпало признаков</span>
            {{ c.matched.length }} из {{ c.matched.length + c.missingSupporting.length }}
          </td>
          <td role="cell">
            <span class="small muted label" aria-hidden="true">Контекст учтён?</span>
            {{ contextText(c) }}
            <span v-if="contextCount > 0" class="small muted extra">{{ knownContext(c) }} из {{ contextCount }}</span>
          </td>
          <td role="cell">
            <span class="small muted label" aria-hidden="true">Отзывы</span>
            <template v-if="feedbackCount(c) > 0">
              <strong class="adapted num">×{{ formatNumber(c.breakdown.multiplier) }}</strong>
              <span class="small muted extra">{{ plural(feedbackCount(c), ['отзыв', 'отзыва', 'отзывов']) }}</span>
            </template>
            <template v-else>нет</template>
          </td>
        </tr>
        <tr v-show="open.includes(c.ruleId)" :id="`${id}-${i}-details`" role="row" class="details">
          <td role="cell" colspan="6">
            <CandidateDetails
              :candidate="c"
              :context-count="contextCount"
              :interpretation-id="interpretationId"
              :species-id="speciesId"
              :params="params"
              :repeating="repeating"
              :repeat-error="repeatedFrom === c.ruleId ? repeatError : ''"
              :feedback="feedback.find((f) => f.ruleId === c.ruleId)"
              @repeat="$emit('repeat', c.ruleId)"
            />
          </td>
        </tr>
      </template>
    </tbody>
  </table>
</template>

<style scoped>
table {
  width: 100%;
  table-layout: fixed;
  border-collapse: collapse;
  background: var(--card);
  border-radius: 1.25rem;
  overflow: hidden;
}

th,
td {
  padding: 1rem 0.75rem;
  text-align: left;
  vertical-align: top;
  font-weight: 400;
  overflow-wrap: anywhere;
}

th:first-child,
td:first-child {
  padding-left: 1.5rem;
}

th:last-child,
td:last-child {
  padding-right: 1.5rem;
}

thead th {
  padding-block: 0.75rem;
  color: var(--muted);
}

thead th:first-child {
  width: 33%;
}

thead th:nth-child(2) {
  width: 23%;
}

.candidate {
  position: relative;
  border-top: 1px solid var(--line);
}

.main {
  --track: #fff;

  background: var(--lilac);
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

.details > td {
  padding-block: 1.25rem 1.75rem;
  border-top: 1px dashed var(--line);
}

/* На узком экране строка — карточка. У всех карточек одни и те же поля на одних местах */
@media (max-width: 60rem) {
  table,
  tbody,
  .details,
  .details > td {
    display: block;
  }

  table {
    background: none;
    border-radius: 0;
    overflow: visible;
  }

  thead {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }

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

  .details > td {
    margin-top: 0.25rem;
    padding: 1.25rem 1rem;
    border: 0;
    border-radius: 1.25rem;
    background: var(--card);
  }
}
</style>
