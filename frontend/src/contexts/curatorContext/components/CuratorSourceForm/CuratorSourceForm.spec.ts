import { flushPromises } from '@vue/test-utils';
import InputNumber from 'primevue/inputnumber';
import { expect, it } from 'vitest';
import { failure, fakeApi, lateAnswer, mountAt, PARAMS, SPECIES } from '@/testing';
import CuratorSourceForm from './index.vue';

async function openForm() {
  const rules = [{ id: 'r1', code: 'r1', interpretation: 'Ей хорошо', sources: [] }];
  const api = fakeApi({
    'GET /species/cat': { id: 'cat', name: 'Кошка', features: [], rules },
    'GET /species/dog': { id: 'dog', name: 'Собака', features: [], rules: [] },
  });
  const { wrapper } = await mountAt('/curator', CuratorSourceForm, { species: SPECIES, params: PARAMS, sources: [] });
  await wrapper.findAll('input[type=radio]')[0]!.setValue(true);
  await flushPromises();
  await wrapper.get('input[name=rule]').setValue(true);
  return { wrapper, api };
}

it('links to the journal of the species the source was sent for', async () => {
  const { wrapper, api } = await openForm();
  const answer = lateAnswer();
  api.answers['POST /curator/sources'] = answer.promise;
  for (const field of wrapper.findAll('input:not([type=radio]), textarea')) await field.setValue('Текст');
  wrapper.getComponent(InputNumber).vm.$emit('update:modelValue', 2020);
  await wrapper.get('form').trigger('submit');
  expect(api.calls).toContain('POST /curator/sources');

  await wrapper.findAll('input[type=radio]')[1]!.setValue(true);
  answer.resolve({ batchId: 'b1', eventId: 'e1' });
  await flushPromises();
  expect(wrapper.get('a').attributes('href')).toBe('/adaptation?species=cat&event=e1');
});

it('keeps the rules when their reload fails', async () => {
  const { wrapper, api } = await openForm();
  api.answers['GET /species/cat'] = failure(500, 'Сбой');
  await wrapper.setProps({ sources: [] });
  await flushPromises();
  expect(wrapper.text()).toContain('Сбой');
  expect(wrapper.find('input[name=rule]').exists()).toBe(true);
});
