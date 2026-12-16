<script setup lang="ts">
import { computed } from 'vue';
import { plural } from '../../shared/format';
import type { Params } from '../adaptation';
import { originalLang, SourceCard } from '../knowledge';
import ConfidenceBreakdown from './ConfidenceBreakdown.vue';
import ConfidenceScale from './ConfidenceScale.vue';
import FeedbackForm from './FeedbackForm.vue';
import type { Candidate } from './types';

const props = defineProps<{
  candidate: Candidate;
  /** Основная трактовка, альтернатива или ниже порога */
  status: string;
  main?: boolean;
  contextCount: number;
  interpretationId: string;
  speciesId: string;
  params: Params;
  repeating: boolean;
  repeatError: string;
}>();
defineEmits<{ repeat: [] }>();

// Первым — источник, который определил уровень и потолок: лучший из проверенных
const sortedSources = computed(() =>
  [...props.candidate.sources].sort(
    (a, b) =>
      Number(b.verification === 'verified') - Number(a.verification === 'verified') ||
      a.evidenceLevel.localeCompare(b.evidenceLevel) ||
      b.year - a.year,
  ),
);
const mainSource = computed(() => sortedSources.value[0]!);
const otherSources = computed(() => sortedSources.value.slice(1));
</script>

<template>
  <!-- Частей ровно шесть: на столько строк рассчитана общая сетка карточек в InterpretationView -->
  <article class="card" tabindex="-1" :class="{ leading: main }">
    <header>
      <h3>{{ candidate.interpretation }}</h3>
      <p class="small status">{{ status }}</p>
    </header>

    <ConfidenceScale :candidate="candidate" :threshold="params.insufficientDataThreshold" />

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

    <FeedbackForm
      :interpretation-id="interpretationId"
      :rule-id="candidate.ruleId"
      :species-id="speciesId"
      :limits="params.multiplier"
      :repeating="repeating"
      :repeat-error="repeatError"
      @repeat="$emit('repeat')"
    />

    <section>
      <h4>Источники</h4>
      <SourceCard
        :source="mainSource"
        :quote="mainSource"
        :by-curator="mainSource.origin === 'curator'"
        :original-lang="originalLang(mainSource.origin)"
      />
      <details v-if="otherSources.length > 0" class="others">
        <summary>Ещё {{ plural(otherSources.length, ['источник', 'источника', 'источников']) }} с цитатами</summary>
        <ul>
          <li v-for="source in otherSources" :key="source.code">
            <SourceCard
              :source="source"
              :quote="source"
              :by-curator="source.origin === 'curator'"
              :original-lang="originalLang(source.origin)"
            />
          </li>
        </ul>
      </details>
    </section>
  </article>
</template>

<style scoped>
.card {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: subgrid;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 10px;
}

.card.leading {
  border: 2px solid var(--primary);
}

.card > * {
  padding: 1rem 1.25rem;
}

.card > * + * {
  border-top: 1px solid var(--line);
}

header {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
}

.status {
  color: var(--muted);
  font-weight: 600;
}

.leading .status {
  color: var(--primary);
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

.others li + li {
  margin-top: 1rem;
  padding-top: 1rem;
  border-top: 1px dashed var(--line);
}

@media (max-width: 40rem) {
  .card > * {
    padding-inline: 1rem;
  }
}
</style>
