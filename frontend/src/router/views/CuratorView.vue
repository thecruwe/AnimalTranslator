<script setup lang="ts">
import Skeleton from 'primevue/skeleton';
import { onMounted } from 'vue';
import { fetchParams } from '@/contexts/adaptationContext/public';
import { CuratorSourceForm, CuratorSourceList, fetchCuratorSources } from '@/contexts/curatorContext/public';
import { fetchSpecies } from '@/contexts/knowledgeContext/public';
import { useRequest } from '@/infra/api/useRequest';
import LoadError from '@/ui/LoadError/index.vue';

const { data, error, loading, run } = useRequest(async () => {
  const [species, sources, params] = await Promise.all([fetchSpecies(), fetchCuratorSources(), fetchParams()]);
  return { species, sources, params };
});
onMounted(run);
</script>

<template>
  <div class="page">
    <header class="stack">
      <h1 tabindex="-1">Куратор</h1>
      <p class="prose muted">
        Здесь к существующему правилу добавляют новый источник с цитатой. Правила, признаки и исходные источники
        куратор не меняет. Входа по паролю в прототипе нет.
      </p>
    </header>

    <LoadError v-if="error" :message="error" :loading="loading" :stale="data !== null" @retry="run" />
    <template v-if="!data && !error">
      <Skeleton height="12rem" />
      <Skeleton height="10rem" />
    </template>
    <div v-if="data" class="columns">
      <CuratorSourceForm :species="data.species" :params="data.params" :sources="data.sources" @added="run" />
      <CuratorSourceList :species="data.species" :sources="data.sources" @revoked="run" />
    </div>
  </div>
</template>

<style scoped>
.columns {
  display: grid;
  grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr);
  gap: 1.5rem;
  align-items: start;
}

@media (max-width: 60rem) {
  .columns {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
