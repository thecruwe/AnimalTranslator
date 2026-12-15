<script setup lang="ts">
import Button from 'primevue/button';
import Message from 'primevue/message';
import ProgressSpinner from 'primevue/progressspinner';
import { onMounted } from 'vue';
import { slowRequests } from './shared/api/http';
import { useHealthStore } from './shared/health/health.store';

// Каркас (этап 0): проверяем только связь фронт → API → база.
const health = useHealthStore();
onMounted(() => health.check());
</script>

<template>
  <main class="page">
    <h1>Переводчик животных</h1>

    <Message v-if="slowRequests > 0" severity="info">
      Сервер просыпается: бесплатный хостинг засыпает без запросов, запуск занимает до минуты.
      Страница обновится сама.
    </Message>

    <ProgressSpinner v-if="health.state === 'loading'" style="width: 2rem; height: 2rem" />
    <Message v-else-if="health.state === 'ok'" severity="success">
      API и база данных доступны.
    </Message>
    <Message v-else-if="health.state === 'error'" severity="error">
      {{ health.message }}
    </Message>

    <Button
      label="Проверить снова"
      icon="pi pi-refresh"
      severity="secondary"
      :loading="health.state === 'loading'"
      @click="health.check()"
    />
  </main>
</template>

<style scoped>
.page {
  max-width: 40rem;
  margin: 0 auto;
  padding: 2rem 1rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
  align-items: flex-start;
}
</style>
