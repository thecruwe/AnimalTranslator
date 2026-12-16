<script setup lang="ts">
import { computed } from 'vue';
import { formatConfidence } from '@/utils/format';
import { EventLinks } from '@/contexts/adaptationContext/public';
import type { Candidate, Interpretation } from '../../domain/types';

/** Что изменилось после повтора с тем же вводом и какие события журнала это вызвали. */
const props = defineProps<{
  result: Interpretation;
  /** null — прежний ответ не загрузился */
  previous: Interpretation | null;
}>();

const candidates = ({ interpretation, alternatives, belowThreshold }: Interpretation) =>
  [interpretation, ...alternatives, ...belowThreshold].filter((c): c is Candidate => c !== null);

const before = computed(() => new Map(props.previous ? candidates(props.previous).map((c) => [c.ruleId, c]) : []));

/** Правило прежнего ответа, если теперь основной ответ другой. */
const replacedRule = computed(() => {
  const was = props.previous?.interpretation?.ruleId;
  return was === props.result.interpretation?.ruleId ? undefined : was;
});

/** Прежний основной ответ и все трактовки, у которых изменилось число или появились новые события. */
const changes = computed(() =>
  candidates(props.result)
    .map((now) => {
      const was = before.value.get(now.ruleId);
      const known = new Set(was?.adaptationEvents.map((e) => e.id));
      return { now, was, events: now.adaptationEvents.filter((e) => !known.has(e.id)) };
    })
    .filter(
      ({ now, was, events }) =>
        now.ruleId === replacedRule.value || was?.confidence !== now.confidence || events.length > 0,
    ),
);

/** События пропадают из объяснения только после сброса: откат дописывает своё событие, а старое остаётся. */
const wasReset = computed(() => {
  const current = new Set(candidates(props.result).flatMap((c) => c.adaptationEvents.map((e) => e.id)));
  return [...before.value.values()].some((c) => c.adaptationEvents.some((e) => !current.has(e.id)));
});

/** Число изменилось, но два показанных знака совпали: без пояснения «0.60 → 0.60» выглядит ошибкой. */
const changedInvisibly = (was: Candidate, now: Candidate) =>
  was.confidence !== now.confidence && formatConfidence(was.confidence) === formatConfidence(now.confidence);

const headline = computed(() => {
  if (!props.previous) return 'Прежний ответ не загрузился, поэтому сравнить с ним не получилось.';
  const was = props.previous.interpretation;
  const now = props.result.interpretation;
  if (was && !now) return 'Раньше ответ был, теперь его уверенность ниже порога.';
  if (!was && now) return 'Раньше данных для ответа не хватало, теперь их достаточно.';
  if (was?.ruleId !== now?.ruleId) return 'Ответ сменился: раньше основным был другой.';
  if (changes.value.length === 0) return 'Ничего не изменилось: ответ и уверенность прежние.';
  return was?.confidence === now?.confidence
    ? 'Основной ответ прежний, его уверенность не изменилась.'
    : 'Ответ прежний, изменилась его уверенность.';
});
</script>

<template>
  <section class="change stack" aria-label="Что изменилось после повтора">
    <p class="small">
      <strong>{{ headline }}</strong>
    </p>
    <ul v-if="previous && changes.length > 0" class="stack">
      <li v-for="{ now, was, events } in changes" :key="now.ruleId" class="small">
        <template v-if="now.ruleId === replacedRule">Прежний ответ: </template>{{ now.interpretation }}
        <strong class="num value">
          {{ was ? formatConfidence(was.confidence) : 'не было' }} → {{ formatConfidence(now.confidence) }}
        </strong>
        <template v-if="was && changedInvisibly(was, now)"> (сдвиг меньше сотой, точное число в расчёте)</template>
        <EventLinks v-if="events.length > 0" :events="events" :species-id="result.species.id" />
      </li>
    </ul>
    <p v-if="wasReset" class="small">
      Причина — сброс адаптации.
      <RouterLink :to="{ name: 'adaptation', query: { species: result.species.id } }">Журнал вида</RouterLink>
    </p>
    <p v-else-if="previous && changes.length > 0 && changes.every((c) => c.events.length === 0)" class="small">
      Отзывов и источников куратора за это время не было: обновились сами правила или параметры.
    </p>
  </section>
</template>

<style scoped>
.change {
  gap: 0.5rem;
  padding: 0.75rem 1rem;
  border-radius: 1rem;
  background: var(--page);
}

.value {
  white-space: nowrap;
}

strong {
  font-weight: 600;
}
</style>
