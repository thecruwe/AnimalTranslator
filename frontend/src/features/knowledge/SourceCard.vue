<script setup lang="ts">
import Tag from 'primevue/tag';
import type { Quote, Source } from './types';

defineProps<{ source: Source; quote: Quote; byCurator?: boolean }>();
</script>

<template>
  <article class="source">
    <h4>{{ source.title }}</h4>
    <p class="small muted">{{ source.authors }}, {{ source.year }}</p>

    <div class="row tags">
      <Tag severity="secondary" :value="`Уровень ${source.evidenceLevel}`" />
      <Tag v-if="source.verification === 'unverified'" severity="warn" value="Не проверен" />
      <Tag v-if="byCurator" class="curator" value="Добавил куратор" />
    </div>

    <p>{{ quote.paraphraseRu }}</p>
    <blockquote class="small">«{{ quote.quote }}»</blockquote>
    <p class="small muted">{{ quote.locator }}</p>

    <p class="row small">
      <a v-if="source.url" :href="source.url" target="_blank" rel="noopener">Открыть источник</a>
      <a v-if="source.doi" :href="`https://doi.org/${source.doi}`" target="_blank" rel="noopener">
        DOI {{ source.doi }}
      </a>
      <span v-if="source.isbn">ISBN {{ source.isbn }}</span>
    </p>

    <details v-if="source.verificationNote" class="small">
      <summary>Как проверен</summary>
      <p class="muted">{{ source.verificationNote }}</p>
    </details>
  </article>
</template>

<style scoped>
.source {
  display: grid;
  gap: 0.375rem;
  overflow-wrap: anywhere;
}

.tags {
  gap: 0.375rem;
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
</style>
