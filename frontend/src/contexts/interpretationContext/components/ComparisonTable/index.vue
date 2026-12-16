<script setup lang="ts">
import { ref, useId, watch } from 'vue';
import type { Params } from '@/contexts/adaptationContext/public';
import type { Candidate, FeedbackResult } from '../../domain/types';
import CandidateDetails from '../CandidateDetails/index.vue';
import ComparisonRow from '../ComparisonRow/index.vue';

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
        <ComparisonRow
          :candidate="c"
          :main="c.ruleId === mainRuleId"
          :context-count="contextCount"
          :threshold="params.insufficientDataThreshold"
          :open="open.includes(c.ruleId)"
          :details-id="`${id}-${i}-details`"
          @toggle="toggle(c.ruleId)"
        />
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

th {
  padding: 0.75rem;
  text-align: left;
  vertical-align: top;
  font-weight: 400;
  color: var(--muted);
  overflow-wrap: anywhere;
}

th:first-child {
  padding-left: 1.5rem;
  width: 33%;
}

th:nth-child(2) {
  width: 23%;
}

th:last-child {
  padding-right: 1.5rem;
}

.details > td {
  padding: 1.25rem 1.5rem 1.75rem;
  overflow-wrap: anywhere;
  border-top: 1px dashed var(--line);
}

/* На узком экране таблица распадается на карточки (ComparisonRow) */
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

  .details > td {
    margin-top: 0.25rem;
    padding: 1.25rem 1rem;
    border: 0;
    border-radius: 1.25rem;
    background: var(--card);
  }
}
</style>
