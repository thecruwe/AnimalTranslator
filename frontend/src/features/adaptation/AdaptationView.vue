<script setup lang="ts">
import Select from 'primevue/select';
import Skeleton from 'primevue/skeleton';
import { computed, onMounted, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useRequest } from '../../shared/api/useRequest';
import LoadError from '../../shared/ui/LoadError.vue';
import { fetchSpecies } from '../knowledge';
import { fetchChangedRules, fetchCuratorSources, fetchEvents, fetchParams } from './api';
import ChangedRules from './ChangedRules.vue';
import EventJournal from './EventJournal.vue';
import ParamsPanel from './ParamsPanel.vue';
import ResetPanel from './ResetPanel.vue';

const route = useRoute();
const router = useRouter();

// Фильтр живёт в адресе: ссылка на событие из карточки трактовки открывает журнал нужного вида
const speciesId = computed(() => (route.query.species as string | undefined) ?? null);
const eventId = computed(() => (route.query.event as string | undefined) ?? null);

const {
  data: state,
  error: stateError,
  loading: stateLoading,
  run: loadState,
} = useRequest(async () => {
  const [species, changedRules, curatorSources, params] = await Promise.all([
    fetchSpecies(),
    fetchChangedRules(),
    fetchCuratorSources(),
    fetchParams(),
  ]);
  return { species, changedRules, curatorSources, params };
});
const {
  data: events,
  error: eventsError,
  loading: eventsLoading,
  run: loadEvents,
} = useRequest(() => fetchEvents(speciesId.value));

onMounted(loadState);
watch(speciesId, loadEvents, { immediate: true });

const speciesNames = computed(() => Object.fromEntries(state.value?.species.map((s) => [s.id, s.name]) ?? []));
const speciesOptions = computed(() => [{ id: null, name: 'Все виды' }, ...(state.value?.species ?? [])]);
const changedRules = computed(
  () => state.value?.changedRules.filter((r) => !speciesId.value || r.speciesId === speciesId.value) ?? [],
);

function filterBy(id: string | null) {
  router.replace({ query: id ? { species: id } : {} });
}

function reload() {
  loadState();
  loadEvents();
}
</script>

<template>
  <div class="page">
    <header class="stack">
      <h1 tabindex="-1">Адаптация</h1>
      <p class="prose muted">
        Отзывы меняют множитель правила, источники куратора — его силу и потолок. Исходные правила и источники при
        этом не переписываются, а каждое изменение попадает в журнал.
      </p>
    </header>

    <LoadError v-if="stateError" :message="stateError" :loading="stateLoading" @retry="reload" />
    <template v-else-if="!state">
      <Skeleton height="12rem" />
      <Skeleton height="16rem" />
    </template>

    <template v-else>
      <div class="filter">
        <span id="species-filter">Показать</span>
        <Select
          :model-value="speciesId"
          :options="speciesOptions"
          option-label="name"
          option-value="id"
          placeholder="Все виды"
          aria-labelledby="species-filter"
          @update:model-value="filterBy"
        />
      </div>

      <div class="columns">
        <div class="page">
          <ChangedRules :rules="changedRules" :species-names="speciesNames" :limits="state.params.multiplier" />

          <section class="panel stack">
            <h2>Журнал событий</h2>
            <LoadError v-if="eventsError" :message="eventsError" :loading="eventsLoading" @retry="loadEvents" />
            <Skeleton v-else-if="!events" height="12rem" />
            <EventJournal v-else :events="events" :species-names="speciesNames" :highlighted-id="eventId" />
          </section>
        </div>

        <div class="page side">
          <ResetPanel
            :species="state.species"
            :changed-rules="state.changedRules"
            :curator-sources="state.curatorSources"
            :initial-species-id="speciesId"
            @reset="reload"
          />
          <ParamsPanel :params="state.params" />
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.filter {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
}

.columns {
  display: grid;
  grid-template-columns: minmax(0, 1.7fr) minmax(0, 1fr);
  gap: 1.5rem;
  align-items: start;
}

@media (max-width: 60rem) {
  .columns {
    grid-template-columns: minmax(0, 1fr);
  }

  /* Журнал бывает длинным: сброс и параметры не должны прятаться под ним */
  .side {
    order: -1;
  }
}
</style>
