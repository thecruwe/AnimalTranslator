import { ref, shallowRef } from 'vue';
import { ApiError } from './http';

/** Загрузка данных с состояниями «идёт», «ошибка», «готово». Если запросы наложились, действует последний. */
export function useRequest<T>(load: () => Promise<T>) {
  const data = shallowRef<T | null>(null);
  const error = ref('');
  /** Сервер ответил 404: повторять запрос бесполезно */
  const notFound = ref(false);
  const loading = ref(false);
  let lastRun = 0;

  async function run() {
    const current = ++lastRun;
    loading.value = true;
    error.value = '';
    notFound.value = false;
    try {
      const result = await load();
      if (current === lastRun) data.value = result;
    } catch (e) {
      if (current !== lastRun) return;
      error.value = e instanceof Error ? e.message : 'Неизвестная ошибка';
      notFound.value = e instanceof ApiError && e.status === 404;
    } finally {
      if (current === lastRun) loading.value = false;
    }
  }

  return { data, error, notFound, loading, run };
}
