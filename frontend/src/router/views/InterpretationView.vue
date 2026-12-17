<script setup lang="ts">
import Button from 'primevue/button';
import Skeleton from 'primevue/skeleton';
import { computed, watch } from 'vue';
import { useRouter } from 'vue-router';
import {
  ChangeNote,
  ComparisonTable,
  ConfidenceScale,
  EnteredSignal,
  findTied,
  IncompleteRules,
  NoInterpretation,
  ResultHero,
  TieNote,
  useInterpretation,
  useRepeat,
  useSignalStore,
} from '@/contexts/interpretationContext/public';
import LoadError from '@/ui/LoadError/index.vue';
import { focusHeading } from '@/utils/focus';

const props = defineProps<{ id: string; previousId?: string }>();
const router = useRouter();
const signal = useSignalStore();

const { result, previous, error, notFound, loading, run } = useInterpretation(props);
const { repeating, repeatError, repeatedFrom, repeat } = useRepeat(result);

watch([result, notFound], ([loaded, missing]) => {
  if (loaded || missing) focusHeading();
});

const tied = computed(() => (result.value ? findTied(result.value) : []));

function editSignal() {
  signal.restore(result.value!);
  router.push({ name: 'signal' });
}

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
</script>

<template>
  <div class="page">
    <section v-if="notFound" class="panel stack">
      <h1 tabindex="-1">Такой трактовки нет</h1>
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
        <ChangeNote v-if="previousId" :result="result" :previous="previous" />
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
        <ChangeNote v-if="previousId" :result="result" :previous="previous" />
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
