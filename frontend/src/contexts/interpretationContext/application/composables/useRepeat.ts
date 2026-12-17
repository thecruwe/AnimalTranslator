import { ref, type Ref } from 'vue';
import { useRouter } from 'vue-router';
import { rememberFocus } from '@/utils/focus';
import type { Interpretation } from '../../domain/types';
import { interpretSignal } from '../services/interpretations';

/** «Трактовать заново»: тот же ввод ещё раз. Видно, как изменилась уверенность после отзыва, источника или сброса. */
export function useRepeat(result: Ref<Interpretation | undefined>) {
  const router = useRouter();
  const repeating = ref(false);
  const repeatError = ref('');
  /** Где нажали «Трактовать заново»: правило, чей отзыв отправили, или null — шапка. Ошибку показываем там же. */
  const repeatedFrom = ref<string | null>(null);

  async function repeat(from: string | null = null) {
    if (repeating.value) return;
    const restoreFocus = rememberFocus();
    if (repeatedFrom.value !== from) repeatError.value = '';
    repeatedFrom.value = from;
    repeating.value = true;
    const { id: previous, species, input } = result.value!;
    // Экран один на все трактовки, поэтому сравниваем адрес: «Назад» во время запроса меняет id, но не компонент
    const startedAt = router.currentRoute.value;
    const hasLeft = () => router.currentRoute.value !== startedAt;
    try {
      const { id } = await interpretSignal(species.id, input);
      if (hasLeft()) return;
      await router.push({ name: 'interpretation', params: { id }, query: { previous } });
      repeatError.value = '';
    } catch (e) {
      if (hasLeft()) return;
      repeatError.value = `Не удалось трактовать заново, прежний ответ на месте. ${(e as Error).message}`;
    } finally {
      repeating.value = false;
    }
    if (repeatError.value) restoreFocus();
  }

  return { repeating, repeatError, repeatedFrom, repeat };
}
