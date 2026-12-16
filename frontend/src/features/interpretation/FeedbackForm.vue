<script setup lang="ts">
import Button from 'primevue/button';
import InputText from 'primevue/inputtext';
import Message from 'primevue/message';
import { computed, nextTick, ref, useId, useTemplateRef } from 'vue';
import { formatNumber } from '../../shared/format';
import { rememberFocus } from '../../shared/rememberFocus';
import type { Params } from '../adaptation';
import { sendFeedback } from './api';
import type { FeedbackResult, Verdict } from './types';

const props = defineProps<{
  interpretationId: string;
  ruleId: string;
  interpretation: string;
  /** Отзыв, оставленный раньше: второй раз сервер его не примет */
  given?: FeedbackResult;
  heading: 'h3' | 'h4';
  speciesId: string;
  limits: Params['multiplier'];
  /** Идёт повторная трактовка: её запускает экран */
  repeating: boolean;
  repeatError: string;
}>();
defineEmits<{ repeat: [] }>();

const VERDICTS: { value: Verdict; label: string; icon: string }[] = [
  { value: 'fits', label: 'Подошла', icon: 'pi pi-thumbs-up' },
  { value: 'doesnt_fit', label: 'Не подошла', icon: 'pi pi-thumbs-down' },
];

const reasonId = useId();
const verdict = ref<Verdict | null>(null);
const reason = ref('');
const sending = ref(false);
const error = ref('');
const sent = ref<FeedbackResult | null>(null);
const result = computed(() => sent.value ?? props.given);
const resultBlock = useTemplateRef('resultBlock');

async function send() {
  const restoreFocus = rememberFocus();
  sending.value = true;
  error.value = '';
  try {
    sent.value = await sendFeedback(props.interpretationId, {
      ruleId: props.ruleId,
      verdict: verdict.value!,
      reason: reason.value.trim() || undefined,
    });
    // Форма исчезает вместе с фокусом: переносим его на ответ, чтобы клавиатура и скринридер не потеряли место
    await nextTick();
    resultBlock.value?.focus();
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    sending.value = false;
  }
  if (error.value) restoreFocus();
}
</script>

<template>
  <section role="group" :aria-label="`Отзыв на трактовку: ${interpretation}`">
    <component :is="heading" class="heading">Подошла ли трактовка?</component>

    <div v-if="result" ref="resultBlock" class="stack" tabindex="-1">
      <p class="small">
        {{ sent ? 'Отзыв учтён' : 'Вы уже ответили' }}: «{{ VERDICTS.find((v) => v.value === result!.verdict)!.label }}».
        Множитель правила изменился:
        <strong class="num">{{ formatNumber(result.before) }} → {{ formatNumber(result.after) }}</strong>. Этот ответ
        останется прежним, новое число появится в следующей трактовке.
      </p>
      <p class="small muted">Отменить один отзыв нельзя. Исходные множители вида возвращает сброс в разделе «Адаптация».</p>
      <div class="row small">
        <Button label="Трактовать заново" size="small" :loading="repeating" @click="$emit('repeat')" />
        <RouterLink :to="{ name: 'adaptation', query: { species: speciesId, event: result.eventId } }">
          Событие в журнале
        </RouterLink>
      </div>
      <Message v-if="repeatError" severity="error" size="small">{{ repeatError }}</Message>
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
          @click="verdict = verdict === v.value ? null : v.value"
        />
      </div>
      <template v-if="verdict">
        <label :for="reasonId" class="small">Почему? Необязательно, но причина попадёт в журнал</label>
        <InputText :id="reasonId" v-model="reason" maxlength="500" size="small" fluid />
        <Message v-if="error" severity="error" size="small">Отзыв не отправлен. {{ error }}</Message>
        <div><Button type="submit" label="Отправить отзыв" size="small" :loading="sending" /></div>
        <p class="small muted">
          На одну трактовку принимается один отзыв. Он меняет только множитель, в границах от {{ limits.min }} до {{ limits.max }}. Уровень источника и
          потолок остаются прежними.
        </p>
      </template>
    </form>
  </section>
</template>

<style scoped>
.heading {
  font-size: 1rem;
  margin-bottom: 0.5rem;
}

.stack {
  gap: 0.5rem;
}

.chosen,
.chosen:hover {
  background: var(--ink) !important;
  border-color: var(--ink) !important;
  color: #fff !important;
}

@media (max-width: 40rem) {
  section :deep(.p-button) {
    min-height: 2.75rem;
  }
}
</style>
