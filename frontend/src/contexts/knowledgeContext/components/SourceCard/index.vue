<script setup lang="ts">
import Tag from 'primevue/tag';
import { computed } from 'vue';
import { EVIDENCE_LEVELS } from '../../domain/constants';
import type { Quote, Source } from '../../domain/types';

const props = defineProps<{
  source: Source;
  quote: Quote;
  byCurator?: boolean;
  /** Язык названия и цитаты, если известен: чтобы скринридер читал их правильным голосом */
  originalLang?: string;
}>();

const doiUrl = computed(() => (props.source.doi ? `https://doi.org/${props.source.doi}` : null));
const link = computed(() => props.source.url ?? doiUrl.value);
</script>

<template>
  <article class="source">
    <p>{{ quote.paraphraseRu }}</p>
    <blockquote class="small" :lang="originalLang">«{{ quote.quote }}»</blockquote>
    <p class="small muted">{{ quote.locator }}</p>

    <p class="title" :lang="originalLang">
      <a v-if="link" :href="link" target="_blank" rel="noopener">{{ source.title }}</a>
      <template v-else>{{ source.title }}</template>
    </p>
    <p class="small muted">Уровень {{ source.evidenceLevel }}: {{ EVIDENCE_LEVELS[source.evidenceLevel] }}</p>
    <div v-if="source.verification === 'unverified' || byCurator" class="row tags">
      <Tag v-if="source.verification === 'unverified'" class="unverified" icon="pi pi-exclamation-triangle" value="Не проверен" />
      <Tag v-if="byCurator" class="curator" value="Добавил куратор" />
    </div>

    <details class="small">
      <summary>Об источнике</summary>
      <div class="about">
        <p :lang="originalLang">{{ source.citation }}</p>
        <p v-if="doiUrl">
          DOI <a :href="doiUrl" target="_blank" rel="noopener">{{ source.doi }}</a>
        </p>
        <p v-if="source.isbn">ISBN {{ source.isbn }}</p>
        <p v-if="source.verificationNote" class="muted">{{ source.verificationNote }}</p>
      </div>
    </details>
  </article>
</template>

<style scoped>
.source {
  display: grid;
  gap: 0.375rem;
  overflow-wrap: anywhere;
}

.title {
  font-weight: 600;
}

.tags {
  gap: 0.375rem;
}

/* Не охра: такой источник ничего не изменил */
.unverified {
  background: var(--track);
  color: var(--ink);
}

.curator {
  background: var(--adapted-soft);
  color: var(--adapted);
}

blockquote {
  font-style: italic;
  color: var(--muted);
}

summary {
  cursor: pointer;
  color: var(--primary);
}

.about {
  display: grid;
  gap: 0.375rem;
  padding-top: 0.375rem;
}

/* Пальцем должно быть легко попасть */
@media (max-width: 40rem) {
  .title a,
  summary {
    padding-block: 0.75rem;
  }

  .title a {
    display: block;
  }
}
</style>
