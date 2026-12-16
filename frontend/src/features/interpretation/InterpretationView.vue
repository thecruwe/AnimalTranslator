<script setup lang="ts">
import Button from 'primevue/button';
import Skeleton from 'primevue/skeleton';
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useRequest } from '../../shared/api/useRequest';
import { formatDate, formatNumber } from '../../shared/format';
import LoadError from '../../shared/ui/LoadError.vue';
import { fetchInterpretation, interpretSignal } from './api';
import CandidateCard from './CandidateCard.vue';
import EnteredSignal from './EnteredSignal.vue';
import IncompleteRules from './IncompleteRules.vue';
import NoInterpretation from './NoInterpretation.vue';
import { useSignalStore } from './signal.store';
import type { Candidate } from './types';

const props = defineProps<{ id: string }>();
const router = useRouter();
const signal = useSignalStore();

const { data: result, error, notFound, loading, run } = useRequest(() => fetchInterpretation(props.id));
watch(
  () => props.id,
  () => {
    result.value = null;
    run();
  },
  { immediate: true },
);

// Экран сменил содержимое: ставим фокус в начало ответа, иначе он остаётся на исчезнувшей кнопке
const heading = useTemplateRef('heading');
watch(result, async (loaded) => {
  if (!loaded) return;
  await nextTick();
  heading.value?.focus({ preventScroll: true });
});

const candidates = computed(() =>
  result.value?.interpretation ? [result.value.interpretation, ...result.value.alternatives] : [],
);

/** При равной уверенности порядок задаёт движок: выше правило с большим числом обязательных признаков. */
const tieNote = computed(() => {
  const [first, second] = candidates.value;
  if (!first || !second || first.confidence !== second.confidence) return '';
  const requiredCount = (c: Candidate) => c.matched.filter((f) => f.role === 'required').length;
  return requiredCount(first) > requiredCount(second)
    ? 'У первых трактовок уверенность одинаковая. Основной названа та, у которой больше обязательных признаков: она точнее описывает ситуацию.'
    : 'У первых трактовок уверенность одинаковая и обязательных признаков поровну, поэтому порядок между ними условный.';
});

function editSignal() {
  signal.restore(result.value!);
  router.push({ name: 'signal' });
}

const repeating = ref(false);
const repeatError = ref('');

/** Тот же ввод ещё раз: видно, как изменилась уверенность после отзыва, нового источника или сброса. */
async function repeat() {
  if (repeating.value) return;
  repeating.value = true;
  repeatError.value = '';
  try {
    const { id } = await interpretSignal(result.value!.species.id, result.value!.input);
    await router.push({ name: 'interpretation', params: { id } });
  } catch (e) {
    repeatError.value = (e as Error).message;
  } finally {
    repeating.value = false;
  }
}
</script>

<template>
  <div class="page">
    <section v-if="notFound" class="panel stack">
      <h1>Такой трактовки нет</h1>
      <p class="prose">Проверьте ссылку: возможно, она скопирована не целиком. Или опишите сигнал заново.</p>
      <div><Button label="Ввести сигнал" @click="router.push({ name: 'signal' })" /></div>
    </section>
    <LoadError v-else-if="error" :message="error" :loading="loading" @retry="run" />
    <template v-else-if="!result">
      <Skeleton height="2.5rem" width="60%" />
      <Skeleton height="8rem" />
      <Skeleton height="24rem" />
    </template>

    <template v-else>
      <header class="head">
        <div>
          <h1 ref="heading" tabindex="-1">{{ result.species.name }}: результат</h1>
          <p class="small muted">Ответ от {{ formatDate(result.createdAt) }}. Он сохранён и больше не меняется.</p>
        </div>
        <div class="row">
          <Button label="Изменить сигнал" icon="pi pi-pencil" variant="outlined" @click="editSignal" />
          <Button
            label="Трактовать заново"
            icon="pi pi-refresh"
            variant="outlined"
            :loading="repeating"
            @click="repeat"
          />
        </div>
      </header>
      <LoadError v-if="repeatError" :message="repeatError" :loading="repeating" @retry="repeat" />

      <EnteredSignal :result="result" />

      <NoInterpretation v-if="result.outcome !== 'interpreted'" :result="result" @edit="editSignal" />

      <section v-else class="stack">
        <h2>{{ candidates.length > 1 ? 'Трактовка и альтернативы' : 'Трактовка' }}</h2>
        <p class="prose muted">
          Уверенность от 0 до 1 показывает, насколько трактовка опирается на данные. Это не вероятность, что она
          верна. И это не диагноз: если животному плохо, покажите его ветеринару.
        </p>
        <!-- Карточки могут не поместиться в один ряд, поэтому сначала короткое сравнение -->
        <div v-if="candidates.length > 1" class="panel stack">
          <ul class="summary">
            <li v-for="candidate in candidates" :key="candidate.ruleId">
              <!-- Обычная ссылка, а не RouterLink: браузер сам переводит фокус на карточку -->
              <a :href="`#rule-${candidate.ruleId}`">{{ candidate.interpretation }}</a>
              <div class="track"><div class="fill" :style="{ width: `${candidate.confidence * 100}%` }" /></div>
              <strong class="num">{{ formatNumber(candidate.confidence) }}</strong>
            </li>
          </ul>
          <p v-if="tieNote" class="small prose">{{ tieNote }}</p>
        </div>
        <div class="cards">
          <CandidateCard
            v-for="(candidate, index) in candidates"
            :id="`rule-${candidate.ruleId}`"
            :key="candidate.ruleId"
            :candidate="candidate"
            :status="index === 0 ? 'Основная трактовка' : 'Альтернатива'"
            :main="index === 0"
            :context-count="result.parsed.context.length"
            :interpretation-id="result.id"
            :species-id="result.species.id"
            :params="result.params"
            :repeating="repeating"
            :repeat-error="repeatError"
            @repeat="repeat"
          />
        </div>
        <p v-if="candidates.length === 1" class="muted">
          Альтернатив нет: другие правила к этому сигналу не подошли или совпали слишком слабо.
        </p>
      </section>

      <section v-if="result.belowThreshold.length > 0" class="stack">
        <h2>Совпало, но слишком слабо</h2>
        <p class="prose muted">
          Уверенность этих правил ниже порога {{ result.params.insufficientDataThreshold }}, поэтому трактовкой
          приложение их не считает.
        </p>
        <div class="cards">
          <CandidateCard
            v-for="candidate in result.belowThreshold"
            :key="candidate.ruleId"
            :candidate="candidate"
            status="Ниже порога"
            :context-count="result.parsed.context.length"
            :interpretation-id="result.id"
            :species-id="result.species.id"
            :params="result.params"
            :repeating="repeating"
            :repeat-error="repeatError"
            @repeat="repeat"
          />
        </div>
      </section>

      <IncompleteRules v-if="result.incomplete.length > 0" :rules="result.incomplete" />
    </template>
  </div>
</template>

<style scoped>
.head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
}

.summary {
  display: grid;
  gap: 0.75rem;
}

.summary li {
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr) 3rem;
  align-items: center;
  gap: 0.375rem 1.25rem;
}

.summary strong {
  text-align: right;
}

.track {
  height: 0.5rem;
  overflow: hidden;
  border-radius: 999px;
  background: var(--track);
}

.fill {
  height: 100%;
  background: var(--primary);
}

@media (max-width: 52rem) {
  .summary li {
    grid-template-columns: minmax(0, 1fr) 3rem;
  }

  .summary a {
    grid-column: 1 / -1;
  }
}

/* Строки у карточек общие (subgrid): одинаковые части соседних трактовок стоят на одной высоте */
.cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 23rem), 1fr));
  column-gap: 1rem;
}

.cards > * {
  grid-row: span 6;
  margin-bottom: 1rem;
}

.cards > :only-child {
  max-width: 48rem;
}
</style>
