<script setup lang="ts">
import { computed } from 'vue';
import { formatNumber, plural } from '../../../../utils/format';
import type { Params } from '../../../adaptationContext/public';
import { originalLang, SourceCard } from '../../../knowledgeContext/public';
import type { Candidate, FeedbackResult } from '../../domain/types';
import ConfidenceBreakdown from '../ConfidenceBreakdown/index.vue';
import FeedbackForm from '../FeedbackForm/index.vue';

const props = defineProps<{
  candidate: Candidate;
  contextCount: number;
  interpretationId: string;
  speciesId: string;
  params: Params;
  repeating: boolean;
  repeatError: string;
  /** Отзыв, который уже оставили на эту трактовку */
  feedback?: FeedbackResult;
}>();
defineEmits<{ repeat: [] }>();

/** Сколько цитат видно сразу. Вторая часто подтверждает то, чего нет в первой: ситуацию, а не само состояние. */
const OPEN_SOURCES = 2;

// Первым — источник, который определил уровень и потолок: лучший из проверенных
const sortedSources = computed(() =>
  [...props.candidate.sources].sort(
    (a, b) =>
      Number(b.verification === 'verified') - Number(a.verification === 'verified') ||
      a.evidenceLevel.localeCompare(b.evidenceLevel) ||
      b.year - a.year,
  ),
);
const groups = computed(() => [sortedSources.value.slice(0, OPEN_SOURCES), sortedSources.value.slice(OPEN_SOURCES)]);
const firstSetsCeiling = computed(
  () => sortedSources.value.length > 1 && sortedSources.value[0]!.verification === 'verified',
);
</script>

<template>
  <div class="details">
    <div class="columns">
      <div class="column">
        <section>
          <h4>Признаки</h4>
          <ul class="features">
            <li v-for="f in candidate.matched" :key="f.code">
              <i class="pi pi-check" aria-hidden="true" /><span>{{ f.label }}</span>
            </li>
            <li v-for="f in candidate.missingSupporting" :key="f.code" class="muted">
              <i class="pi pi-minus" aria-hidden="true" /><span>Не отмечено: {{ f.label }}</span>
            </li>
            <li v-for="f in candidate.unaccountedContext" :key="f.code" class="muted">
              <i class="pi pi-exclamation-triangle" aria-hidden="true" /><span>Правило не учитывает: {{ f.label }}</span>
            </li>
          </ul>
        </section>

        <ConfidenceBreakdown
          :candidate="candidate"
          :context-count="contextCount"
          :species-id="speciesId"
          :params="params"
        />
      </div>
      <div class="column">
        <section>
          <h4>Источники</h4>
          <p v-if="firstSetsCeiling" class="small muted note">
            Потолок {{ formatNumber(candidate.breakdown.ceiling) }} определил первый источник: его уровень самый высокий.
          </p>
          <component
            :is="i === 0 ? 'div' : 'details'"
            v-for="(sources, i) in groups.filter((g) => g.length > 0)"
            :key="i"
            :class="{ others: i > 0 }"
          >
            <summary v-if="i > 0">
              Ещё {{ plural(sources.length, ['источник', 'источника', 'источников']) }} с цитатами
            </summary>
            <ul class="sources">
              <li v-for="source in sources" :key="source.code">
                <SourceCard
                  :source="source"
                  :quote="source"
                  :by-curator="source.origin === 'curator'"
                  :original-lang="originalLang(source.origin)"
                />
              </li>
            </ul>
          </component>
        </section>

        <FeedbackForm
          :interpretation-id="interpretationId"
          :rule-id="candidate.ruleId"
          :interpretation="candidate.interpretation"
          :given="feedback"
          :species-id="speciesId"
          :limits="params.multiplier"
          :repeating="repeating"
          :repeat-error="repeatError"
          @repeat="$emit('repeat')"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Две колонки — когда хватает места самому блоку, а не экрану: у альтернативы он узкий */
.details {
  container-type: inline-size;
}

.columns,
.column {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-content: start;
  gap: 1.75rem 2.5rem;
}

@container (min-width: 42rem) {
  .columns {
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  }
}

h4 {
  margin-bottom: 0.625rem;
}

.features {
  display: grid;
  gap: 0.25rem;
  font-size: 0.9375rem;
}

.features li {
  display: flex;
  gap: 0.5rem;
}

.features i {
  margin-top: 0.3rem;
  font-size: 0.8125rem;
}

.features .pi-check {
  color: var(--primary);
}

.others {
  margin-top: 0.75rem;
  border-top: 1px dashed var(--line);
}

.others > summary {
  padding-block: 0.75rem;
  cursor: pointer;
  color: var(--primary);
  font-weight: 600;
}

.note {
  margin-bottom: 0.75rem;
}

.sources li + li {
  margin-top: 1rem;
  padding-top: 1rem;
  border-top: 1px dashed var(--line);
}
</style>
