<script setup lang="ts">
import Message from 'primevue/message';
import { computed, nextTick, watch } from 'vue';
import { formatDate, formatNumber, plural } from '../../../shared/lib/format';
import { JOURNAL_LIMIT } from '../api/adaptation';
import type { JournalEvent } from '../model/types';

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

const ICONS: Record<JournalEvent['type'], string> = {
  feedback_applied: 'pi-comment',
  curator_added: 'pi-book',
  curator_revoked: 'pi-undo',
  reset_species: 'pi-refresh',
  reset_all: 'pi-refresh',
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
      class="panel"
      :class="{ highlighted: event.id === highlightedId }"
    >
      <i
        class="pi icon"
        :class="[ICONS[event.type], { adapts: event.type === 'feedback_applied' || event.type === 'curator_added' }]"
        aria-hidden="true"
      />
      <div class="event">
        <div class="row head">
          <h3>№{{ event.seq }}. {{ TITLES[event.type] }}</h3>
          <span class="small muted">
            {{ event.speciesId ? speciesNames[event.speciesId] : 'Все виды' }}, {{ formatDate(event.createdAt) }}
          </span>
        </div>
        <p class="change num">{{ describeChange(event) }}</p>
        <p class="small">{{ event.reason }}</p>
        <p v-if="event.rule" class="small muted">Правило: {{ event.rule.interpretation }}</p>
      </div>
    </li>
  </ol>
</template>

<style scoped>
ol {
  display: grid;
  gap: 0.5rem;
}

li {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 0.875rem;
  padding: 0.875rem 1rem;
  overflow-wrap: anywhere;
}

.event {
  display: grid;
  gap: 0.125rem;
}

.icon {
  display: grid;
  place-items: center;
  width: 2.5rem;
  height: 2.5rem;
  border-radius: 50%;
  background: var(--track);
}

/* Охра — у событий, которые меняют трактовки. Откат и сброс возвращают всё как было */
.adapts {
  background: var(--adapted-soft);
  color: var(--adapted);
}

.head {
  justify-content: space-between;
}

.change {
  font-weight: 500;
}

.highlighted {
  background: var(--adapted-soft);
  outline: 2px solid var(--adapted);
}
</style>
