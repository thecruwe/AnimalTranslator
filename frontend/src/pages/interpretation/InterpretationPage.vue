<script setup lang="ts">
import Button from 'primevue/button';
import Skeleton from 'primevue/skeleton';
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  ChangeNote,
  ComparisonTable,
  ConfidenceScale,
  EnteredSignal,
  fetchInterpretation,
  findTied,
  IncompleteRules,
  interpretSignal,
  NoInterpretation,
  ResultHero,
  TieNote,
  useSignalStore,
} from '../../features/interpretation';
import { useRequest } from '../../shared/api/useRequest';
import { focusHeading, rememberFocus } from '../../shared/lib/focus';
import LoadError from '../../shared/ui/LoadError.vue';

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

const tied = computed(() => (result.value ? findTied(result.value) : []));

function editSignal() {
  signal.restore(result.value!);
  router.push({ name: 'signal' });
}

const repeating = ref(false);
const repeatError = ref('');
/** Где нажали «Трактовать заново»: правило, чей отзыв отправили, или null — шапка. Ошибку показываем там же. */
const repeatedFrom = ref<string | null>(null);

/** Общее для таблиц экрана. */
const tableProps = computed(() => ({
  contextCount: result.value!.parsed.context.length,
  interpretationId: result.value!.id,
  speciesId: result.value!.species.id,
  params: result.value!.params,
  feedback: result.value!.feedback,
  repeating: repeating.value,
  repeatedFrom: repeatedFrom.value,
  repeatError: repeatError.value,
}));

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
      <ResultHero
        v-else
        :result="result"
        :title="result.interpretation.interpretation"
        :status="tied.length > 0 ? `одна из ${tied.length + 1} равных трактовок` : 'основная трактовка'"
      >
        <template v-if="tied.length > 0" #tie>
          <TieNote :main="result.interpretation" :tied="tied" />
        </template>
        <ConfidenceScale :candidate="result.interpretation" :threshold="result.params.insufficientDataThreshold" />
        <p class="small prose">
          Число показывает, насколько ответ опирается на данные. Это не вероятность и не диагноз: если животному
          плохо, покажите его ветеринару.
        </p>
        <ChangeNote v-if="previousId" :result="result" :previous="data!.previous" />
        <template #actions>
          <Button label="Изменить сигнал" @click="editSignal" />
          <Button label="Трактовать заново" variant="outlined" :loading="repeating" @click="repeat()" />
        </template>
      </ResultHero>
      <LoadError
        v-if="repeatError && repeatedFrom === null"
        :message="repeatError"
        :loading="repeating"
        @retry="repeat()"
      />

      <EnteredSignal :result="result" />

      <section v-if="result.interpretation" class="stack">
        <h2>Сравнение трактовок</h2>
        <p v-if="result.alternatives.length === 0" class="muted">
          Альтернатив нет: другие правила к этому сигналу не подошли или совпали слишком слабо.
        </p>
        <p v-else class="small muted">
          Полосы в одном масштабе, от 0 до 1. Первая отметка — порог, заштриховано то, что выше потолка.
        </p>
        <ComparisonTable
          label="Сравнение трактовок"
          :candidates="[result.interpretation, ...result.alternatives]"
          :main-rule-id="result.interpretation.ruleId"
          v-bind="tableProps"
          @repeat="repeat"
        />
      </section>

      <section v-if="result.belowThreshold.length > 0" class="stack">
        <h2>Совпало, но слишком слабо</h2>
        <p class="prose muted">
          Уверенность этих правил ниже порога {{ result.params.insufficientDataThreshold }}, поэтому трактовкой
          приложение их не считает.
        </p>
        <ComparisonTable
          label="Слишком слабые совпадения"
          :candidates="result.belowThreshold"
          v-bind="tableProps"
          @repeat="repeat"
        />
      </section>

      <IncompleteRules v-if="result.incomplete.length > 0" :rules="result.incomplete" />
    </template>
  </div>
</template>
