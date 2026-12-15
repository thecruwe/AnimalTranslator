import { defineStore } from 'pinia';
import { ref } from 'vue';
import { ApiError, getJson } from '../api/http';

type HealthState = 'idle' | 'loading' | 'ok' | 'error';

/** Состояние связи с бэкендом и базой. */
export const useHealthStore = defineStore('health', () => {
  const state = ref<HealthState>('idle');
  const message = ref('');

  async function check() {
    state.value = 'loading';
    message.value = '';
    try {
      await getJson<{ status: string; db: string }>('/health');
      state.value = 'ok';
    } catch (e) {
      state.value = 'error';
      // 503 означает, что API живо, но не отвечает база
      message.value =
        e instanceof ApiError && e.status === 503
          ? 'API работает, но база данных недоступна.'
          : e instanceof Error
            ? e.message
            : 'Неизвестная ошибка';
    }
  }

  return { state, message, check };
});
