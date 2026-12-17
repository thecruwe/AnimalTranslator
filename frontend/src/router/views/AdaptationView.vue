<script setup lang="ts">
import Message from 'primevue/message';
import Skeleton from 'primevue/skeleton';
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  ChangedRules,
  EventJournal,
  fetchChangedRules,
  fetchEvents,
  fetchParams,
  ParamsPanel,
  ResetPanel,
} from '@/contexts/adaptationContext/public';
import { fetchCuratorSources } from '@/contexts/curatorContext/public';
import { fetchSpecies, SpeciesChips } from '@/contexts/knowledgeContext/public';
import { useRequest } from '@/infra/api/useRequest';
import LoadError from '@/ui/LoadError/index.vue';

const route = useRoute();
const router = useRouter();

// Фильтр живёт в адресе: ссылка на событие из карточки трактовки открывает журнал нужного вида
const speciesId = computed(() => (route.query.species as string | undefined) || null);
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
  data: journal,
  error: eventsError,
  loading: eventsLoading,
  run: loadEvents,
} = useRequest(async () => {
  const id = speciesId.value;
  return { speciesId: id, events: await fetchEvents(id) };
});

onMounted(loadState);
watch(speciesId, loadEvents, { immediate: true });

// При сбое прежний журнал остаётся, только если он того же вида: под новым фильтром чужие события обманут
watch(eventsError, (message) => {
  if (message && journal.value?.speciesId !== speciesId.value) journal.value = null;
});

const unknownSpecies = ref('');
watch([state, speciesId], () => {
  if (!state.value || !speciesId.value || state.value.species.some((s) => s.id === speciesId.value)) return;
  unknownSpecies.value = speciesId.value;
  // Событие из ссылки оставляем: оно может найтись в общем журнале
  router.replace({ query: { event: route.query.event } });
});

const speciesNames = computed(() => Object.fromEntries(state.value?.species.map((s) => [s.id, s.name]) ?? []));
const changedRules = computed(
  () => state.value?.changedRules.filter((r) => !speciesId.value || r.speciesId === speciesId.value) ?? [],
);

function filterBy(id: string | null) {
  unknownSpecies.value = '';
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

    <LoadError
      v-if="stateError"
      :message="stateError"
      :loading="stateLoading"
      :stale="state !== null"
      @retry="reload"
    />
    <template v-if="!state && !stateError">
      <Skeleton height="12rem" />
      <Skeleton height="16rem" />
    </template>

    <template v-if="state">
      <Message v-if="unknownSpecies" severity="warn">
        Вида «{{ unknownSpecies }}» нет в базе. Показаны все виды.
      </Message>
      <SpeciesChips
        :species="state.species"
        :model-value="speciesId"
        label="Показать вид"
        all-label="Все виды"
        @update:model-value="filterBy"
      />

      <div class="columns">
        <ChangedRules :rules="changedRules" :species-names="speciesNames" :limits="state.params.multiplier" />

        <div class="page side">
          <ResetPanel
            :species="state.species.find((s) => s.id === speciesId)"
            :changed-rules="state.changedRules"
            :curator-sources="state.curatorSources"
            @reset="reload"
          />
          <ParamsPanel :params="state.params" />
        </div>

        <section class="stack journal">
          <h2>Журнал событий</h2>
          <LoadError
            v-if="eventsError"
            :message="eventsError"
            :loading="eventsLoading"
            :stale="journal !== null"
            @retry="loadEvents"
          />
          <EventJournal
            v-if="journal"
            :events="journal.events"
            :species-names="speciesNames"
            :highlighted-id="eventId"
          />
          <Skeleton v-else-if="!eventsError" height="12rem" />
        </section>
      </div>
    </template>
  </div>
</template>

<style scoped>
/* Журнал бывает длинным, поэтому в разметке он последний: на телефоне сброс и параметры под ним не прячутся */
.columns {
  display: grid;
  grid-template-columns: minmax(0, 1.7fr) minmax(0, 1fr);
  grid-template-rows: auto 1fr;
  gap: 1.5rem;
  align-items: start;
}

.side {
  grid-area: 1 / 2 / span 2;
}

.journal {
  grid-column: 1;
}

@media (max-width: 60rem) {
  .columns {
    grid-template-columns: minmax(0, 1fr);
  }

  .side {
    grid-area: auto;
  }
}
</style>
