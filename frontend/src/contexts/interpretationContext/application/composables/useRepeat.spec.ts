import { flushPromises } from '@vue/test-utils';
import { expect, it } from 'vitest';
import { ref } from 'vue';
import { failure, fakeApi, lateAnswer, mountAt } from '@/testing';
import type { Interpretation } from '../../domain/types';
import { useRepeat } from './useRepeat';

async function startRepeat() {
  const answer = lateAnswer();
  fakeApi({ 'POST /interpretations': answer.promise });
  const result = ref<Interpretation | undefined>({
    id: 'old',
    species: { id: 'cat', name: 'Кошка' },
    input: { features: ['purring'] },
  } as Interpretation);
  let repeat!: ReturnType<typeof useRepeat>;
  const { router } = await mountAt('/interpretations/old', {
    setup() {
      repeat = useRepeat(result);
      return () => null;
    },
  });
  void repeat.repeat();
  return { router, answer, result, repeat };
}

it('opens the new answer with a link to the previous one', async () => {
  const { router, answer } = await startRepeat();
  answer.resolve({ id: 'new' });
  await flushPromises();
  expect(router.currentRoute.value.fullPath).toBe('/interpretations/new?previous=old');
});

// Компонент тот же, меняется только id в адресе: проверки «размонтирован» здесь не хватило бы
it.each([
  ['answer', { id: 'new' }],
  ['error', failure(500, 'Сбой')],
])('ignores a late %s after moving to another interpretation', async (_, late) => {
  const { router, answer, result, repeat } = await startRepeat();
  await router.push('/interpretations/other');
  result.value = undefined;
  answer.resolve(late);
  await flushPromises();
  expect(router.currentRoute.value.fullPath).toBe('/interpretations/other');
  expect(repeat.repeatError.value).toBe('');
  expect(repeat.repeating.value).toBe(false);
});
