<script setup lang="ts">
import { formatDate } from '../../../../utils/format';
import { SpeciesIcon } from '../../../knowledgeContext/public';
import type { Interpretation } from '../../domain/types';

/** Верх экрана: чей сигнал и каков ответ. В слотах — что к ответу добавить. */
defineProps<{ result: Interpretation; title: string; status?: string }>();
</script>

<template>
  <header class="hero">
    <SpeciesIcon :species-id="result.species.id" class="icon" />
    <div class="answer">
      <p class="species">
        <strong>{{ result.species.name }}</strong>
        <span v-if="status">{{ status }}</span>
      </p>
      <h1 tabindex="-1">{{ title }}</h1>
      <slot name="tie" />
      <slot />
      <div class="row actions"><slot name="actions" /></div>
      <p class="small muted">Ответ от {{ formatDate(result.createdAt) }}. Он сохранён и больше не меняется.</p>
    </div>
  </header>
</template>

<style scoped>
.hero {
  --track: #fff;

  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 22rem);
  align-items: center;
  gap: 2rem;
  padding: 2rem 2.5rem;
  background: var(--lilac);
  border-radius: 2rem;
}

.answer {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1rem;
}

.icon {
  order: 1;
  width: 100%;
  height: auto;
  max-height: 20rem;
  stroke-width: 0.9;
}

.species {
  display: flex;
  flex-wrap: wrap;
  gap: 0 0.625rem;
}

@media (max-width: 52rem) {
  .actions :deep(.p-button) {
    min-height: 2.75rem;
  }

  .hero {
    position: relative;
    grid-template-columns: minmax(0, 1fr);
    padding: 1rem 1.25rem 1.25rem;
    border-radius: 1.5rem;
  }

  .answer {
    gap: 0.75rem;
  }

  .species {
    flex-direction: column;
    justify-content: center;
    min-height: 5rem;
    padding-right: 6rem;
  }

  .icon {
    position: absolute;
    top: 0.75rem;
    right: 1rem;
    width: 5.5rem;
    height: 5.5rem;
    stroke-width: 1.5;
  }
}
</style>
