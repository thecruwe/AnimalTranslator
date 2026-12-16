import { computed, watch } from 'vue';
import { useRequest } from '../../../../infra/api/useRequest';
import { fetchInterpretation } from '../services/interpretations';

/** Сохранённая трактовка и, если её получили повтором, прежний ответ для сравнения. */
export function useInterpretation(props: { id: string; previousId?: string }) {
  const { data, error, notFound, loading, run } = useRequest(async () => {
    const [result, previous] = await Promise.all([
      fetchInterpretation(props.id),
      // Без сравнения экран остаётся полезным: о сбое скажет ChangeNote
      props.previousId ? fetchInterpretation(props.previousId).catch(() => null) : null,
    ]);
    return { result, previous };
  });

  watch(
    () => props.id,
    () => {
      data.value = null;
      run();
    },
    { immediate: true },
  );

  return {
    result: computed(() => data.value?.result),
    previous: computed(() => data.value?.previous ?? null),
    error,
    notFound,
    loading,
    run,
  };
}
