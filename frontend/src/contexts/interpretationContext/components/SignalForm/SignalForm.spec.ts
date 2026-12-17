import { flushPromises } from '@vue/test-utils';
import { expect, it } from 'vitest';
import { fakeApi, lateAnswer, mountAt, SPECIES } from '@/testing';
import SignalForm from './index.vue';

async function submitSignal() {
  const answer = lateAnswer();
  fakeApi({
    'GET /species': SPECIES,
    'GET /species/cat': {
      id: 'cat',
      name: 'Кошка',
      features: [{ code: 'purring', kind: 'signal', category: 'sound', label: 'Мурлычет' }],
      rules: [{ id: 'r1' }],
    },
    'POST /interpretations': answer.promise,
  });
  const { wrapper, router } = await mountAt('/', SignalForm);
  await flushPromises();
  await wrapper.get('input[type=radio]').setValue(true);
  await flushPromises();
  await wrapper.get('textarea').setValue('мурлычет');
  await wrapper.get('form').trigger('submit');
  return { router, answer };
}

it('opens the result when the user is still on the form', async () => {
  const { router, answer } = await submitSignal();
  answer.resolve({ id: 'i1' });
  await flushPromises();
  expect(router.currentRoute.value.fullPath).toBe('/interpretations/i1');
});

it('does not pull the user back from another screen', async () => {
  const { router, answer } = await submitSignal();
  await router.push('/curator');
  answer.resolve({ id: 'i1' });
  await flushPromises();
  expect(router.currentRoute.value.fullPath).toBe('/curator');
});
