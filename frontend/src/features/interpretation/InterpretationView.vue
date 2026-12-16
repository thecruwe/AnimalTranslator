<script setup lang="ts">
import Button from 'primevue/button';
import Skeleton from 'primevue/skeleton';
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useRequest } from '../../shared/api/useRequest';
import { focusHeading } from '../../shared/focusHeading';
import { formatConfidence, plural } from '../../shared/format';
import { rememberFocus } from '../../shared/rememberFocus';
import LoadError from '../../shared/ui/LoadError.vue';
import { fetchInterpretation, interpretSignal } from './api';
import CandidateDetails from './CandidateDetails.vue';
import CandidateRow from './CandidateRow.vue';
import ChangeNote from './ChangeNote.vue';
import ConfidenceScale from './ConfidenceScale.vue';
import EnteredSignal from './EnteredSignal.vue';
import IncompleteRules from './IncompleteRules.vue';
import NoInterpretation from './NoInterpretation.vue';
import ResultHero from './ResultHero.vue';
import { useSignalStore } from './signal.store';
import type { Candidate } from './types';

const props = defineProps<{ id: string; previousId?: string }>();
const router = useRouter();
const signal = useSignalStore();

const { data, error, notFound, loading, run } = useRequest(async () => {
  const [result, previous] = await Promise.all([
    fetchInterpretation(props.id),
    // Без сравнения экран остаётся полезным: о сбое скажет ChangeNote
    props.previousId ? fetchInterpretation(props.previousId).catch(() => null) : null,
  ]);
  return { result, previous };
});
const result = computed(() => data.value?.result);
watch(
  () => props.id,
  () => {
    data.value = null;
    run();
  },
  { immediate: true },
);

watch(result, (loaded) => {
  if (loaded) focusHeading();
});

/** При равной уверенности порядок задаёт движок: выше правило с большим числом обязательных признаков. */
const tieNote = computed(() => {
  const first = result.value?.interpretation;
  const second = result.value?.alternatives[0];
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
/** Где нажали «Трактовать заново»: правило, чей отзыв отправили, или null — шапка. Ошибку показываем там же. */
const repeatedFrom = ref<string | null>(null);

const detailsProps = (candidate: Candidate) => ({
  candidate,
  contextCount: result.value!.parsed.context.length,
  interpretationId: result.value!.id,
  speciesId: result.value!.species.id,
  params: result.value!.params,
  repeating: repeating.value,
  repeatError: repeatedFrom.value === candidate.ruleId ? repeatError.value : '',
  feedback: result.value!.feedback.find((f) => f.ruleId === candidate.ruleId),
});

/** Тот же ввод ещё раз: видно, как изменилась уверенность после отзыва, нового источника или сброса. */
async function repeat(from: string | null = null) {
  if (repeating.value) return;
  const restoreFocus = rememberFocus();
  if (repeatedFrom.value !== from) repeatError.value = '';
  repeatedFrom.value = from;
  repeating.value = true;
  try {
    const { id } = await interpretSignal(result.value!.species.id, result.value!.input);
    await router.push({ name: 'interpretation', params: { id }, query: { previous: props.id } });
    repeatError.value = '';
  } catch (e) {
    repeatError.value = `Не удалось трактовать заново, прежний ответ на месте. ${(e as Error).message}`;
  } finally {
    repeating.value = false;
  }
  if (repeatError.value) restoreFocus();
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
      <NoInterpretation v-if="!result.interpretation" :result="result" @edit="editSignal">
        <ChangeNote v-if="previousId" :result="result" :previous="data!.previous" />
        <!-- Повтор поможет, только если что-то совпало: отзыв или источник куратора могут поднять число -->
        <template v-if="result.belowThreshold.length > 0" #actions>
          <Button label="Трактовать заново" variant="outlined" :loading="repeating" @click="repeat()" />
        </template>
      </NoInterpretation>
      <ResultHero v-else :result="result" :title="result.interpretation.interpretation" status="основная трактовка">
        <ConfidenceScale :candidate="result.interpretation" :threshold="result.params.insufficientDataThreshold" />
        <p class="small prose">
          Число показывает, насколько ответ опирается на данные. Это не вероятность и не диагноз: если животному
          плохо, покажите его ветеринару.
        </p>
        <ChangeNote v-if="previousId" :result="result" :previous="data!.previous" />
        <template #actions>
          <Button label="Изменить сигнал" @click="editSignal" />
          <Button label="Трактовать заново" variant="outlined" :loading="repeating" @click="repeat()" />
          <a v-if="result.alternatives.length > 0" href="#alternatives">
            Ещё {{ plural(result.alternatives.length, ['трактовка', 'трактовки', 'трактовок']) }}
          </a>
        </template>
      </ResultHero>
      <LoadError
        v-if="repeatError && repeatedFrom === null"
        :message="repeatError"
        :loading="repeating"
        @retry="repeat()"
      />

      <EnteredSignal :result="result" />

      <template v-if="result.interpretation">
        <section class="stack">
          <h2>Почему {{ formatConfidence(result.interpretation.confidence) }} у основной трактовки</h2>
          <div class="panel why">
            <CandidateDetails
              v-bind="detailsProps(result.interpretation)"
              @repeat="repeat(result.interpretation.ruleId)"
            />
          </div>
        </section>

        <section id="alternatives" class="stack">
          <h2>Альтернативы</h2>
          <p v-if="result.alternatives.length === 0" class="muted">
            Альтернатив нет: другие правила к этому сигналу не подошли или совпали слишком слабо.
          </p>
          <p v-if="tieNote" class="small prose">{{ tieNote }}</p>
          <div v-if="result.alternatives.length > 0" class="rows">
            <CandidateRow
              v-for="candidate in result.alternatives"
              :key="candidate.ruleId"
              v-bind="detailsProps(candidate)"
              @repeat="repeat(candidate.ruleId)"
            />
          </div>
        </section>
      </template>

      <section v-if="result.belowThreshold.length > 0" class="stack">
        <h2>Совпало, но слишком слабо</h2>
        <p class="prose muted">
          Уверенность этих правил ниже порога {{ result.params.insufficientDataThreshold }}, поэтому трактовкой
          приложение их не считает.
        </p>
        <div class="rows">
          <CandidateRow
            v-for="candidate in result.belowThreshold"
            :key="candidate.ruleId"
            v-bind="detailsProps(candidate)"
            @repeat="repeat(candidate.ruleId)"
          />
        </div>
      </section>

      <IncompleteRules v-if="result.incomplete.length > 0" :rules="result.incomplete" />
    </template>
  </div>
</template>

<style scoped>
.rows {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 22rem), 1fr));
  gap: 0.75rem;
}

/* Раскрыта одна — все строки во всю ширину: иначе рядом остаются пустые места */
.rows:has(> [open]) {
  grid-template-columns: minmax(0, 1fr);
}

.why {
  padding: 1.5rem;
}

@media (max-width: 60rem) {
  .why {
    padding: 1.25rem;
  }
}
</style>
