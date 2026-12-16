<script setup lang="ts">
import Button from 'primevue/button';
import Message from 'primevue/message';
import { useConfirm } from 'primevue/useconfirm';
import { ref } from 'vue';
import { plural } from '../../../../utils/format';
import type { Species } from '../../../knowledgeContext/public';
import { resetAdaptation } from '../../application/services/adaptation';
import type { ChangedRule, ResetResult } from '../../domain/types';

const props = defineProps<{
  /** Вид, выбранный на экране. Не выбран — сбросить можно только всё */
  species?: Species;
  changedRules: ChangedRule[];
  /** Источники куратора приходят со страницы: adaptation не зависит от curator */
  curatorSources: { status: string; rule: { speciesId: string } }[];
}>();
const emit = defineEmits<{ reset: [] }>();

const confirm = useConfirm();
const busy = ref(false);
const error = ref('');
const result = ref<ResetResult | null>(null);

const rulesText = (n: number) => plural(n, ['правила', 'правил', 'правил']);
const sourcesText = (n: number) => plural(n, ['источник', 'источника', 'источников']);

/** Без вида — сброс всей адаптации. */
function askReset(target?: Species) {
  const affected = (id: string) => !target || id === target.id;
  const rules = props.changedRules.filter((r) => affected(r.speciesId)).length;
  const sources = props.curatorSources.filter((s) => s.status === 'active' && affected(s.rule.speciesId)).length;

  confirm.require({
    header: target ? `Сбросить адаптацию: ${target.name}?` : 'Сбросить всю адаптацию?',
    message:
      `К 1 вернётся множитель у ${rulesText(rules)}. Отозвано будет: ${sourcesText(sources)} куратора. ` +
      'Журнал сохранится, сброс запишется в него отдельным событием.',
    acceptProps: { label: 'Сбросить', severity: 'danger' },
    // Действие опасное: случайный Enter не должен его запускать
    defaultFocus: 'reject',
    rejectProps: { label: 'Отмена', severity: 'secondary', variant: 'outlined' },
    accept: () => reset(target?.id ?? null),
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

    <div class="row">
      <Button
        v-if="species"
        :label="`Сбросить вид: ${species.name}`"
        severity="danger"
        variant="outlined"
        :loading="busy"
        @click="askReset(species)"
      />
      <Button label="Сбросить всё" severity="danger" variant="outlined" :loading="busy" @click="askReset()" />
    </div>
    <p v-if="!species" class="small muted">Чтобы сбросить один вид, выберите его вверху страницы.</p>

    <Message v-if="error" severity="error">Сбросить не удалось. {{ error }}</Message>
    <Message v-if="result" severity="success">
      Готово. Множитель вернулся к 1 у {{ rulesText(result.resetRules) }}, отозвано:
      {{ sourcesText(result.revokedSources) }}. Событие добавлено в журнал.
    </Message>
  </section>
</template>

<style scoped>
@media (max-width: 40rem) {
  .row > * {
    flex-grow: 1;
    min-height: 2.75rem;
  }
}
</style>
