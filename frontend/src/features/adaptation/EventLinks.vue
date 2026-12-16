<script setup lang="ts">
import type { EventRef } from './types';

// События, изменившие число, со ссылкой на запись в журнале
defineProps<{ events: EventRef[]; speciesId: string }>();
</script>

<template>
  <ul class="events small">
    <li v-for="event in events" :key="event.id">
      {{ event.reason }}
      <RouterLink :to="{ name: 'adaptation', query: { species: speciesId, event: event.id } }">
        Событие №{{ event.seq }} в журнале
      </RouterLink>
    </li>
  </ul>
</template>

<style scoped>
.events {
  display: grid;
  gap: 0.375rem;
  margin-top: 0.25rem;
  padding: 0.5rem 0.625rem;
  border-radius: 6px;
  background: var(--adapted-soft);
  color: var(--adapted);
  overflow-wrap: anywhere;
}

a {
  color: inherit;
  font-weight: 600;
  white-space: nowrap;
}
</style>
