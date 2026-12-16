<script setup lang="ts">
import { computed } from 'vue';
import { formatNumber } from '@/utils/format';
import { EventLinks, type Params } from '@/contexts/adaptationContext/public';
import { EVIDENCE_LEVELS } from '@/contexts/knowledgeContext/public';
import type { Candidate } from '../../domain/types';

const props = defineProps<{
  candidate: Candidate;
  /** Сколько признаков контекста ввели */
  contextCount: number;
  speciesId: string;
  params: Params;
}>();

const breakdown = computed(() => props.candidate.breakdown);

const featureMatchHint = computed(() => {
  const { matched, missingSupporting } = props.candidate;
  if (missingSupporting.length === 0) return 'Совпали все признаки правила';
  const { required, supporting } = props.params.featureWeight;
  const got = matched.reduce((sum, f) => sum + props.params.featureWeight[f.role], 0);
  const total = got + missingSupporting.length * supporting;
  return `Набрано ${got} из ${total}: обязательный признак весит ${required}, дополнительный ${supporting}`;
});
const contextHint = computed(() => {
  const unaccounted = props.candidate.unaccountedContext.length;
  if (props.contextCount === 0) return 'Контекст не указан, штрафа нет';
  if (unaccounted === 0) return 'Правило учитывает весь введённый контекст';
  return `Правило не учитывает ${unaccounted} из ${props.contextCount} признаков контекста, штраф до ${props.params.contextPenalty}`;
});

const feedbackEvents = computed(() => props.candidate.adaptationEvents.filter((e) => e.type === 'feedback_applied'));

/** События, которыми куратор добавил эти источники. Откаченные источники в трактовку не попадают. */
const addedEvents = (codes: string[]) =>
  props.candidate.adaptationEvents.filter((e) => e.type === 'curator_added' && codes.includes(e.after!.sourceCode!));

const bonusEvents = computed(() => addedEvents(breakdown.value.bonusSources));
const unverifiedEvents = computed(() =>
  addedEvents(props.candidate.sources.filter((s) => s.verification === 'unverified').map((s) => s.code)),
);

/** Источники куратора, без которых уровень правила, а с ним и потолок, был бы ниже. */
const ceilingEvents = computed(() => {
  const atLevel = props.candidate.sources.filter(
    (s) => s.verification === 'verified' && s.evidenceLevel === props.candidate.evidenceLevel,
  );
  return atLevel.some((s) => s.origin === 'seed') ? [] : addedEvents(atLevel.map((s) => s.code));
});
</script>

<template>
  <section>
    <h4>Из чего сложилась уверенность</h4>
    <ul class="num">
      <li>
        <p class="line">
          <span>Сила источников</span>
          <strong>{{ formatNumber(breakdown.sourceStrength) }}</strong>
        </p>
        <p class="small muted">
          Исходная {{ formatNumber(breakdown.baseWeight) }}, прибавка за источники куратора
          {{ formatNumber(breakdown.sourceBonus) }}. Исходную задаёт автор правила: это экспертная оценка того, насколько прямо
          цитаты подтверждают трактовку
        </p>
        <EventLinks v-if="bonusEvents.length > 0" :events="bonusEvents" :species-id="speciesId" />
        <template v-if="unverifiedEvents.length > 0">
          <p class="small muted">Не проверены, поэтому прибавки не дают:</p>
          <EventLinks :events="unverifiedEvents" :species-id="speciesId" />
        </template>
      </li>
      <li>
        <p class="line">
          <span>Доля совпавших признаков</span>
          <strong>× {{ formatNumber(breakdown.featureMatch) }}</strong>
        </p>
        <p class="small muted">{{ featureMatchHint }}</p>
      </li>
      <li>
        <p class="line">
          <span>Соответствие контексту</span>
          <strong>× {{ formatNumber(breakdown.contextFit) }}</strong>
        </p>
        <p class="small muted">{{ contextHint }}</p>
      </li>
      <li>
        <p class="line">
          <span>Множитель отзывов</span>
          <strong>× {{ formatNumber(breakdown.multiplier) }}</strong>
        </p>
        <EventLinks v-if="feedbackEvents.length > 0" :events="feedbackEvents" :species-id="speciesId" />
        <p v-else class="small muted">На него пока ничего не повлияло: отзывов нет</p>
      </li>
      <li class="line total">
        <span>Вышло по множителям</span>
        <strong>= {{ formatNumber(breakdown.raw) }}</strong>
      </li>
      <li>
        <p class="line">
          <span>Потолок уровня {{ candidate.evidenceLevel }}</span>
          <strong>{{ formatNumber(breakdown.ceiling) }}</strong>
        </p>
        <p class="small muted">
          Уровень {{ candidate.evidenceLevel }}: {{ EVIDENCE_LEVELS[candidate.evidenceLevel] }}.
          {{ breakdown.capped ? 'Ограничил результат' : 'Результат не ограничил' }}
        </p>
        <template v-if="ceilingEvents.length > 0">
          <p class="small muted">Уровень {{ candidate.evidenceLevel }} правилу дал источник куратора:</p>
          <EventLinks :events="ceilingEvents" :species-id="speciesId" />
        </template>
      </li>
      <li class="line total final">
        <strong>Итоговая уверенность</strong>
        <strong>{{ formatNumber(candidate.confidence) }}</strong>
      </li>
    </ul>
  </section>
</template>

<style scoped>
h4 {
  margin-bottom: 0.5rem;
}

ul {
  display: grid;
  overflow-wrap: anywhere;
  gap: 0.375rem;
  font-size: 0.9375rem;
}

.line {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
}

strong {
  font-weight: 600;
}

/* Число не переносится, подпись может */
.line > :last-child {
  flex-shrink: 0;
}

.total {
  padding-top: 0.375rem;
  border-top: 1px solid var(--ink);
}

.final strong {
  font-weight: 700;
}
</style>
