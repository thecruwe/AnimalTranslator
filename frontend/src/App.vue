<script setup lang="ts">
import ConfirmDialog from 'primevue/confirmdialog';
import Message from 'primevue/message';
import { slowRequests } from './shared/api/http';
</script>

<template>
  <header class="header">
    <div class="inner">
      <RouterLink to="/" class="brand">Переводчик животных</RouterLink>
      <nav class="nav" aria-label="Разделы">
        <RouterLink to="/" :class="{ current: $route.name === 'interpretation' }">Трактовка</RouterLink>
        <RouterLink to="/adaptation">Адаптация</RouterLink>
        <RouterLink to="/curator">Куратор</RouterLink>
      </nav>
    </div>
  </header>

  <main class="main">
    <div aria-live="polite">
      <Message v-if="slowRequests > 0" class="slow" severity="info" icon="pi pi-spin pi-spinner">
        Сервер просыпается: бесплатный хостинг засыпает без запросов, запуск занимает до минуты. Ответ
        появится сам, обновлять страницу не нужно.
      </Message>
    </div>
    <RouterView />
  </main>

  <ConfirmDialog style="width: 28rem; max-width: calc(100vw - 2rem)" />
</template>

<style scoped>
.header {
  background: var(--card);
  border-bottom: 1px solid var(--line);
}

.inner,
.main {
  max-width: 84rem;
  margin: 0 auto;
  padding-inline: 1.5rem;
}

.inner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  column-gap: 2rem;
}

.brand {
  padding-block: 0.75rem;
  font-size: 1.125rem;
  font-weight: 700;
  color: var(--ink);
  text-decoration: none;
}

.nav {
  display: flex;
  gap: 1.5rem;
}

.nav a {
  padding-block: 0.875rem;
  border-bottom: 2px solid transparent;
  color: var(--muted);
  font-weight: 500;
  text-decoration: none;
}

.nav a:hover {
  color: var(--ink);
}

.nav a.router-link-exact-active,
.nav a.current {
  border-color: var(--primary);
  color: var(--primary);
}

.main {
  padding-block: 1.75rem 4rem;
}

.slow {
  margin-bottom: 1.25rem;
}

@media (max-width: 40rem) {
  .inner,
  .main {
    padding-inline: 1rem;
  }

  .brand {
    width: 100%;
    padding-bottom: 0;
  }

  .nav a {
    padding-block: 0.625rem;
  }

  .main {
    padding-top: 1.25rem;
  }
}
</style>
