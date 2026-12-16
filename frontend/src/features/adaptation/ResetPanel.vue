<script setup lang="ts">
import Button from 'primevue/button';
import Message from 'primevue/message';
import Select from 'primevue/select';
import { useConfirm } from 'primevue/useconfirm';
import { computed, ref, watch } from 'vue';
import { plural } from '../../shared/format';
import type { Species } from '../knowledge';
import { resetAdaptation } from './api';
import type { ChangedRule, CuratorSource, ResetResult } from './types';

const props = defineProps<{
  species: Species[];
  changedRules: ChangedRule[];
  curatorSources: CuratorSource[];
  initialSpeciesId: string | null;
}>();
const emit = defineEmits<{ reset: [] }>();

const confirm = useConfirm();
const speciesId = ref(props.initialSpeciesId);
const busy = ref(false);
const error = ref('');
const result = ref<ResetResult | null>(null);

watch(
  () => props.initialSpeciesId,
  (id) => (speciesId.value = id),
);

const speciesName = computed(() => props.species.find((s) => s.id === speciesId.value)?.name);
const rulesText = (n: number) => plural(n, ['правила', 'правил', 'правил']);
const sourcesText = (n: number) => plural(n, ['источник', 'источника', 'источников']);

/** target — id вида, null — всё. */
function askReset(target: string | null) {
  const affected = (id: string) => target === null || id === target;
  const rules = props.changedRules.filter((r) => affected(r.speciesId)).length;
  const sources = props.curatorSources.filter((s) => s.status === 'active' && affected(s.rule.speciesId)).length;

  confirm.require({
    header: target ? `Сбросить адаптацию: ${speciesName.value}?` : 'Сбросить всю адаптацию?',
    message:
      `К 1 вернётся множитель у ${rulesText(rules)}. Отозвано будет: ${sourcesText(sources)} куратора. ` +
      'Журнал сохранится, сброс запишется в него отдельным событием.',
    acceptProps: { label: 'Сбросить', severity: 'danger' },
    // Действие опасное: случайный Enter не должен его запускать
    defaultFocus: 'reject',
    rejectProps: { label: 'Отмена', severity: 'secondary', variant: 'outlined' },
    accept: () => reset(target),
  });
}

async function reset(target: string | null) {
  busy.value = true;
  error.value = '';
  result.value = null;
  try {
    result.value = await resetAdaptation(target);
    emit('reset');
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <section class="panel stack">
    <h2>Сброс</h2>
    <p class="small muted">
      Возвращает множители к 1 и отзывает источники куратора. Исходные данные и журнал остаются.
    </p>

    <div class="species">
      <Select
        v-model="speciesId"
        :options="species"
        option-label="name"
        option-value="id"
        placeholder="Выберите вид"
        aria-label="Вид для сброса"
      />
      <Button
        label="Сбросить вид"
        severity="danger"
        variant="outlined"
        :disabled="!speciesId"
        :loading="busy"
        @click="askReset(speciesId)"
      />
    </div>
    <Button label="Сбросить всё" severity="danger" variant="outlined" :loading="busy" @click="askReset(null)" />

    <Message v-if="error" severity="error">Сбросить не удалось. {{ error }}</Message>
    <Message v-if="result" severity="success">
      Готово. Множитель вернулся к 1 у {{ rulesText(result.resetRules) }}, отозвано:
      {{ sourcesText(result.revokedSources) }}. Событие добавлено в журнал.
    </Message>
  </section>
</template>

<style scoped>
.species {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

/* Не помещаются рядом — кнопка уходит под список */
.species > * {
  flex: 1 0 auto;
  max-width: 100%;
}
</style>
