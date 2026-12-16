<script setup lang="ts">
import Button from 'primevue/button';
import Skeleton from 'primevue/skeleton';
import Textarea from 'primevue/textarea';
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useRequest } from '../../shared/api/useRequest';
import LoadError from '../../shared/ui/LoadError.vue';
import { fetchCatalog, fetchSpecies } from '../knowledge';
import { interpretSignal } from './api';
import FeaturePicker from './FeaturePicker.vue';
import { useSignalStore } from './signal.store';
import SpeciesPicker from './SpeciesPicker.vue';

const router = useRouter();
const signal = useSignalStore();

const {
  data: species,
  error: speciesError,
  loading: speciesLoading,
  run: loadSpecies,
} = useRequest(fetchSpecies);
const {
  data: catalog,
  error: catalogError,
  loading: catalogLoading,
  run: loadCatalog,
} = useRequest(() => fetchCatalog(signal.speciesId!));

onMounted(loadSpecies);
watch(
  () => signal.speciesId,
  (id) => {
    catalog.value = null;
    if (id) loadCatalog();
  },
  { immediate: true },
);

const hasData = computed(() => (catalog.value?.rules.length ?? 0) > 0);
const signals = computed(() => catalog.value?.features.filter((f) => f.kind === 'signal') ?? []);
const contexts = computed(() => catalog.value?.features.filter((f) => f.kind === 'context') ?? []);
// Без данных о виде ответ один и тот же, поэтому ввод не обязателен
const canSubmit = computed(() => !hasData.value || signal.features.length > 0 || signal.text.trim() !== '');

const submitting = ref(false);
const submitError = ref('');

async function submit() {
  submitting.value = true;
  submitError.value = '';
  try {
    const { id } = await interpretSignal(signal.speciesId!, {
      features: signal.features,
      text: signal.text.trim() || undefined,
    });
    await router.push({ name: 'interpretation', params: { id } });
  } catch (e) {
    submitError.value = (e as Error).message;
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <form class="page" @submit.prevent="submit">
    <header class="stack">
      <h1 tabindex="-1">Что хочет сказать животное?</h1>
      <p class="prose muted">
        Выберите животное и отметьте, что заметили. Трактовка строится только по правилам с источниками, у каждого
        вида они свои.
      </p>
    </header>

    <section class="stack">
      <h2>Животное</h2>
      <LoadError v-if="speciesError" :message="speciesError" :loading="speciesLoading" @retry="loadSpecies" />
      <Skeleton v-else-if="!species" height="6rem" />
      <p v-else-if="species.length === 0" class="muted">В базе пока нет ни одного вида.</p>
      <SpeciesPicker
        v-else
        :species="species"
        :model-value="signal.speciesId"
        @update:model-value="signal.selectSpecies"
      />
    </section>

    <template v-if="species && signal.speciesId">
      <LoadError v-if="catalogError" :message="catalogError" :loading="catalogLoading" @retry="loadCatalog" />
      <Skeleton v-else-if="!catalog" height="18rem" />

      <template v-else>
        <div class="features">
          <FeaturePicker
            v-if="hasData"
            v-model="signal.features"
            class="mint"
            title="Сигнал"
            hint="Звук, поза, движение"
            :features="signals"
          />
          <section v-else class="panel stack">
            <h2>{{ catalog.name }}: данных пока нет</h2>
            <p class="prose">
              Для этого вида в базе нет правил с источниками. Описать сигнал можно, но трактовки не будет: правила
              других видов приложение не подставляет.
            </p>
          </section>

          <div class="page">
            <FeaturePicker
              v-if="hasData"
              v-model="signal.features"
              class="sky"
              title="Контекст"
              hint="Где и при каких обстоятельствах"
              :features="contexts"
            />
            <section class="panel stack rose">
              <h2><label for="signal-text">Описание своими словами</label></h2>
              <p id="signal-text-hint" class="small muted">
                Необязательно. Приложение найдёт в тексте признаки из словаря вида и покажет, что поняло, а что нет.
              </p>
              <Textarea
                id="signal-text"
                v-model="signal.text"
                aria-describedby="signal-text-hint"
                rows="3"
                maxlength="1000"
                auto-resize
                fluid
              />
            </section>
          </div>
        </div>

        <LoadError v-if="submitError" :message="submitError" :loading="submitting" @retry="submit" />
        <div class="row submit">
          <Button type="submit" label="Трактовать" size="large" :disabled="!canSubmit" :loading="submitting" />
          <span v-if="!canSubmit" class="small muted">Отметьте хотя бы один признак или опишите сигнал</span>
        </div>
      </template>
    </template>
  </form>
</template>

<style scoped>
.features {
  display: grid;
  grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr);
  gap: 1.5rem;
}

.mint {
  background: var(--mint);
}

.sky {
  background: var(--sky);
}

.rose {
  background: var(--rose);
}

/* Список признаков длинный: кнопка остаётся на виду */
.submit {
  position: sticky;
  bottom: 0;
  padding-block: 0.75rem;
  background: var(--page);
}

.submit .p-button {
  min-width: min(16rem, 100%);
}

@media (max-width: 40rem) {
  .submit .p-button {
    width: 100%;
  }
}

@media (max-width: 60rem) {
  .features {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
