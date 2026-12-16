import { ref, shallowRef } from 'vue';

/** Загрузка данных с состояниями «идёт», «ошибка», «готово». Если запросы наложились, действует последний. */
export function useRequest<T>(load: () => Promise<T>) {
  const data = shallowRef<T | null>(null);
  const error = ref('');
  const loading = ref(false);
  let lastRun = 0;

  async function run() {
    const current = ++lastRun;
    loading.value = true;
    error.value = '';
    try {
      const result = await load();
      if (current === lastRun) data.value = result;
    } catch (e) {
      if (current === lastRun) error.value = e instanceof Error ? e.message : 'Неизвестная ошибка';
    } finally {
      if (current === lastRun) loading.value = false;
    }
  }

  return { data, error, loading, run };
}
