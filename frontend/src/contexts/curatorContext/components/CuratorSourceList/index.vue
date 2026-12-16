<script setup lang="ts">
import Button from 'primevue/button';
import Message from 'primevue/message';
import Tag from 'primevue/tag';
import { useConfirm } from 'primevue/useconfirm';
import { computed, nextTick, ref, useTemplateRef } from 'vue';
import { formatDate } from '../../../../utils/format';
import { SourceCard, type Species } from '../../../knowledgeContext/public';
import { revokeCuratorSource } from '../../application/services/sources';
import type { CuratorSource } from '../../domain/types';

const props = defineProps<{ species: Species[]; sources: CuratorSource[] }>();
const emit = defineEmits<{ revoked: [] }>();

const confirm = useConfirm();
const busyId = ref<string | null>(null);
const error = ref('');
const revokedTitle = ref('');
const revokedMessage = useTemplateRef('revokedMessage');

const active = computed(() => props.sources.filter((s) => s.status === 'active'));
const revoked = computed(() => props.sources.filter((s) => s.status === 'revoked'));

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
    // Запись сейчас уйдёт в свёрнутый список: переносим фокус на сообщение об откате
    await nextTick();
    revokedMessage.value?.focus();
    emit('revoked');
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    busyId.value = null;
  }
}
</script>

<template>
  <section class="stack">
    <h2>Добавлено куратором</h2>
    <Message v-if="error" severity="error">Откатить не удалось. {{ error }}</Message>
    <div v-if="revokedTitle" ref="revokedMessage" tabindex="-1">
      <Message severity="success">«{{ revokedTitle }}» больше не влияет на новые трактовки.</Message>
    </div>
    <p v-if="sources.length === 0" class="muted">
      Пока ничего нет. Добавленный источник появится здесь, и его можно будет откатить.
    </p>
    <p v-else-if="active.length === 0" class="muted">Сейчас ни один источник куратора не действует.</p>
    <component
      :is="items === active ? 'div' : 'details'"
      v-for="items in [active, revoked].filter((list) => list.length > 0)"
      :key="items[0]!.status"
    >
      <summary v-if="items === revoked">Откаченные: {{ revoked.length }}</summary>
      <ul class="stack">
        <li v-for="item in items" :key="item.batchId" class="panel" :class="item.status">
          <div class="row">
            <Tag
              class="status"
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
    </component>
  </section>
</template>

<style scoped>
summary {
  padding-block: 0.75rem;
  color: var(--primary);
  font-weight: 600;
  cursor: pointer;
}

li {
  display: grid;
  gap: 0.5rem;
}

/* Охра — источник сейчас влияет на трактовки */
.active {
  background: var(--adapted-soft);
}

.status {
  background: var(--track);
  color: var(--ink);
}

.active .status {
  background: var(--adapted);
  color: #fff;
}
</style>
