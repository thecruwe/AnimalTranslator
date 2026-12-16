<script setup lang="ts">
import Button from 'primevue/button';
import Message from 'primevue/message';
import Tag from 'primevue/tag';
import { useConfirm } from 'primevue/useconfirm';
import { computed, ref } from 'vue';
import { formatDate } from '../../shared/format';
import { SourceCard, type Species } from '../knowledge';
import { revokeCuratorSource } from './api';
import type { CuratorSource } from './types';

const props = defineProps<{ species: Species[]; sources: CuratorSource[] }>();
const emit = defineEmits<{ revoked: [] }>();

const confirm = useConfirm();
const busyId = ref<string | null>(null);
const error = ref('');
const revokedTitle = ref('');

const speciesNames = computed(() => Object.fromEntries(props.species.map((s) => [s.id, s.name])));

function askRevoke(item: CuratorSource) {
  confirm.require({
    header: 'Откатить источник?',
    message: `«${item.source.title}» перестанет влиять на новые трактовки. Запись останется в этом списке и в журнале.`,
    acceptProps: { label: 'Откатить', severity: 'danger' },
    // Действие опасное: случайный Enter не должен его запускать
    defaultFocus: 'reject',
    rejectProps: { label: 'Отмена', severity: 'secondary', variant: 'outlined' },
    accept: () => revoke(item),
  });
}

async function revoke({ batchId, source }: CuratorSource) {
  busyId.value = batchId;
  error.value = '';
  revokedTitle.value = '';
  try {
    await revokeCuratorSource(batchId);
    revokedTitle.value = source.title;
    // Кнопка «Откатить» сейчас исчезнет: оставляем фокус на самой записи
    document.getElementById(`source-${batchId}`)?.focus();
    emit('revoked');
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    busyId.value = null;
  }
}
</script>

<template>
  <section class="panel stack">
    <h2>Добавлено куратором</h2>
    <Message v-if="error" severity="error">Откатить не удалось. {{ error }}</Message>
    <Message v-if="revokedTitle" severity="success">
      «{{ revokedTitle }}» больше не влияет на новые трактовки.
    </Message>
    <p v-if="sources.length === 0" class="muted">
      Пока ничего нет. Добавленный источник появится здесь, и его можно будет откатить.
    </p>
    <ul v-else>
      <li v-for="item in sources" :id="`source-${item.batchId}`" :key="item.batchId" tabindex="-1">
        <div class="row">
          <Tag
            :severity="item.status === 'active' ? 'success' : 'secondary'"
            :value="item.status === 'active' ? 'Действует' : 'Откачен'"
          />
          <span class="small muted">
            {{ speciesNames[item.rule.speciesId] }}, добавлен {{ formatDate(item.createdAt)
            }}<template v-if="item.revokedAt">, откачен {{ formatDate(item.revokedAt) }}</template>
          </span>
        </div>
        <p class="small">Правило: {{ item.rule.interpretation }}</p>
        <SourceCard :source="item.source" :quote="item.quote" />
        <div v-if="item.status === 'active'">
          <Button
            label="Откатить"
            icon="pi pi-undo"
            severity="danger"
            variant="outlined"
            size="small"
            :loading="busyId === item.batchId"
            @click="askRevoke(item)"
          />
        </div>
      </li>
    </ul>
  </section>
</template>

<style scoped>
li {
  display: grid;
  gap: 0.5rem;
  padding-block: 1rem;
  border-top: 1px solid var(--line);
}

li:last-child {
  padding-bottom: 0;
}
</style>
