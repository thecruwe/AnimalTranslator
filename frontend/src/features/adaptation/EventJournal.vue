<script setup lang="ts">
import Message from 'primevue/message';
import { computed, nextTick, watch } from 'vue';
import { formatDate, formatNumber, plural } from '../../shared/format';
import { JOURNAL_LIMIT } from './api';
import type { JournalEvent } from './types';

const props = defineProps<{
  events: JournalEvent[];
  speciesNames: Record<string, string>;
  /** Событие, на которое пришли по ссылке */
  highlightedId: string | null;
}>();

const TITLES: Record<JournalEvent['type'], string> = {
  feedback_applied: 'Отзыв',
  curator_added: 'Источник добавлен',
  curator_revoked: 'Источник откачен',
  reset_species: 'Сброс вида',
  reset_all: 'Полный сброс',
};

/** Что именно изменилось. */
function describeChange({ type, before, after }: JournalEvent): string {
  switch (type) {
    case 'feedback_applied':
      return `Множитель: ${formatNumber(before!.multiplier!)} → ${formatNumber(after!.multiplier!)}`;
    case 'curator_added':
      return `Уровень ${after!.evidenceLevel}, ${after!.verification === 'verified' ? 'проверен' : 'не проверен'}`;
    case 'curator_revoked':
      return 'Источник больше не влияет на трактовки';
    default: {
      const rules = plural(before!.multipliers!.length, ['множитель', 'множителя', 'множителей']);
      const sources = plural(before!.curatorBatchIds!.length, ['источник', 'источника', 'источников']);
      return `Возвращено к 1: ${rules}. Отозвано: ${sources}`;
    }
  }
}

const isMissing = computed(
  () => props.highlightedId !== null && !props.events.some((e) => e.id === props.highlightedId),
);

watch(
  [() => props.highlightedId, () => props.events],
  async ([id]) => {
    await nextTick();
    if (id) document.getElementById(`event-${id}`)?.scrollIntoView({ block: 'center' });
  },
  { immediate: true },
);
</script>

<template>
  <Message v-if="isMissing" severity="warn">
    Этого события нет среди последних {{ JOURNAL_LIMIT }} записей выбранного вида.
  </Message>
  <p v-if="events.length === 0" class="muted">
    Событий пока нет. Здесь появятся отзывы, источники куратора и сбросы.
  </p>
  <ol v-else>
    <li
      v-for="event in events"
      :id="`event-${event.id}`"
      :key="event.id"
      :class="{ highlighted: event.id === highlightedId }"
    >
      <div class="row head">
        <h3>№{{ event.seq }}. {{ TITLES[event.type] }}</h3>
        <span class="small muted">
          {{ event.speciesId ? speciesNames[event.speciesId] : 'Все виды' }}, {{ formatDate(event.createdAt) }}
        </span>
      </div>
      <p class="change num">{{ describeChange(event) }}</p>
      <p class="small">{{ event.reason }}</p>
      <p v-if="event.rule" class="small muted">Правило: {{ event.rule.interpretation }}</p>
    </li>
  </ol>
</template>

<style scoped>
li {
  display: grid;
  gap: 0.125rem;
  padding: 0.75rem 0.625rem;
  border-top: 1px solid var(--line);
  overflow-wrap: anywhere;
}

.head {
  justify-content: space-between;
}

.change {
  font-weight: 500;
}

.highlighted {
  border-radius: 6px;
  background: var(--adapted-soft);
  outline: 1px solid var(--adapted);
}
</style>
