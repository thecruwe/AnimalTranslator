<script setup lang="ts">
import Button from 'primevue/button';
import InputText from 'primevue/inputtext';
import Message from 'primevue/message';
import { ref, useId } from 'vue';
import { formatNumber } from '../../shared/format';
import type { Params } from '../adaptation';
import { sendFeedback } from './api';
import type { FeedbackResult, Verdict } from './types';

const props = defineProps<{
  interpretationId: string;
  ruleId: string;
  speciesId: string;
  limits: Params['multiplier'];
}>();
defineEmits<{ repeat: [] }>();

const VERDICTS: { value: Verdict; label: string; icon: string }[] = [
  { value: 'fits', label: 'Подошло', icon: 'pi pi-thumbs-up' },
  { value: 'doesnt_fit', label: 'Не подошло', icon: 'pi pi-thumbs-down' },
];

const reasonId = useId();
const verdict = ref<Verdict | null>(null);
const reason = ref('');
const sending = ref(false);
const error = ref('');
const result = ref<FeedbackResult | null>(null);

async function send() {
  sending.value = true;
  error.value = '';
  try {
    result.value = await sendFeedback(props.interpretationId, {
      ruleId: props.ruleId,
      verdict: verdict.value!,
      reason: reason.value.trim() || undefined,
    });
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    sending.value = false;
  }
}
</script>

<template>
  <section>
    <h4>Подошла ли трактовка?</h4>

    <div v-if="result" class="stack" role="status">
      <p class="small">
        Отзыв учтён. Множитель правила:
        <strong class="num">{{ formatNumber(result.before) }} → {{ formatNumber(result.after) }}</strong>. Этот ответ
        не изменится, новое число появится в следующей трактовке.
      </p>
      <div class="row small">
        <Button label="Трактовать заново" size="small" @click="$emit('repeat')" />
        <RouterLink :to="{ name: 'adaptation', query: { species: speciesId, event: result.eventId } }">
          Событие в журнале
        </RouterLink>
      </div>
    </div>

    <form v-else class="stack" @submit.prevent="send">
      <div class="row">
        <Button
          v-for="v in VERDICTS"
          :key="v.value"
          :label="v.label"
          :icon="v.icon"
          size="small"
          severity="secondary"
          variant="outlined"
          :class="{ chosen: verdict === v.value }"
          :aria-pressed="verdict === v.value"
          @click="verdict = v.value"
        />
      </div>
      <template v-if="verdict">
        <label :for="reasonId" class="small">Почему? Необязательно, но причина попадёт в журнал</label>
        <InputText :id="reasonId" v-model="reason" maxlength="500" size="small" fluid />
        <Message v-if="error" severity="error" size="small">Отзыв не отправлен. {{ error }}</Message>
        <div><Button type="submit" label="Отправить отзыв" size="small" :loading="sending" /></div>
      </template>
      <p class="small muted">
        Отзыв меняет только множитель, в границах от {{ limits.min }} до {{ limits.max }}. Уровень источника и потолок
        остаются прежними.
      </p>
    </form>
  </section>
</template>

<style scoped>
h4 {
  margin-bottom: 0.5rem;
}

.stack {
  gap: 0.5rem;
}

.chosen,
.chosen:hover {
  background: var(--primary-soft) !important;
  border-color: var(--primary) !important;
  color: var(--primary) !important;
}
</style>
