import { flushPromises } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { ChangedRules, EventJournal, ResetPanel } from '@/contexts/adaptationContext/public';
import { CuratorSourceForm, CuratorSourceList } from '@/contexts/curatorContext/public';
import { failure, fakeApi, mountAt, PARAMS, SPECIES } from '@/testing';
import AdaptationView from './AdaptationView.vue';
import CuratorView from './CuratorView.vue';
import InterpretationView from './InterpretationView.vue';

const STALE = 'Обновить данные не удалось, показаны прежние. Сбой';
const SKELETON = '[data-pc-name=skeleton]';

const openApi = () =>
  fakeApi({
    'GET /species': SPECIES,
    'GET /params': PARAMS,
    'GET /curator/sources': [],
    'GET /adaptation/multipliers': [],
    'GET /adaptation/events': [],
    'GET /adaptation/events&speciesId=cat': [],
  });

describe('AdaptationView', () => {
  it('keeps loaded data next to the error when a reload fails', async () => {
    const api = openApi();
    const { wrapper } = await mountAt('/adaptation', AdaptationView);
    await flushPromises();
    api.answers['GET /adaptation/multipliers'] = failure(500, 'Сбой');
    api.answers['GET /adaptation/events'] = failure(500, 'Сбой');
    wrapper.getComponent(ResetPanel).vm.$emit('reset');
    await flushPromises();
    expect(wrapper.text().split(STALE)).toHaveLength(3); // сверху страницы и над журналом
    expect(wrapper.findComponent(ChangedRules).exists()).toBe(true);
    expect(wrapper.findComponent(EventJournal).exists()).toBe(true);
  });

  it('shows only the error when the first load fails', async () => {
    const api = openApi();
    api.answers['GET /species'] = failure(500, 'Сбой');
    const { wrapper } = await mountAt('/adaptation', AdaptationView);
    await flushPromises();
    expect(wrapper.text()).toContain('Сбой');
    expect(wrapper.text()).not.toContain('показаны прежние');
    expect(wrapper.find(SKELETON).exists()).toBe(false);
  });

  it('does not leave events of another species under a new filter', async () => {
    const api = openApi();
    const { wrapper, router } = await mountAt('/adaptation?species=cat', AdaptationView);
    await flushPromises();
    api.answers['GET /adaptation/events&speciesId=dog'] = failure(500, 'Сбой');
    await router.push('/adaptation?species=dog');
    await flushPromises();
    expect(wrapper.text()).toContain('Сбой');
    expect(wrapper.text()).not.toContain('показаны прежние');
    expect(wrapper.findComponent(EventJournal).exists()).toBe(false);
  });

  it('explains an unknown species in the address and resets the filter', async () => {
    const api = openApi();
    api.answers['GET /adaptation/events&speciesId=fox'] = failure(404, 'Вида «fox» нет в базе');
    const { wrapper, router } = await mountAt('/adaptation?species=fox&event=e1', AdaptationView);
    await flushPromises();
    expect(wrapper.text()).toContain('Вида «fox» нет в базе. Показаны все виды.');
    expect(router.currentRoute.value.fullPath).toBe('/adaptation?event=e1');
    expect(wrapper.findComponent(EventJournal).exists()).toBe(true);

    await wrapper.findAll('input[type=radio]')[1]!.setValue(true);
    await flushPromises();
    expect(router.currentRoute.value.fullPath).toBe('/adaptation?species=cat');
    expect(wrapper.text()).not.toContain('нет в базе');
  });
});

it('CuratorView keeps the form and the list when a reload fails', async () => {
  const api = openApi();
  const { wrapper } = await mountAt('/curator', CuratorView);
  await flushPromises();
  const form = wrapper.getComponent(CuratorSourceForm);
  const { element } = form;
  api.answers['GET /curator/sources'] = failure(500, 'Сбой');
  form.vm.$emit('added');
  await flushPromises();
  expect(wrapper.text()).toContain(STALE);
  // Тот же экземпляр: введённое в форму не потерялось
  expect(wrapper.getComponent(CuratorSourceForm).element === element).toBe(true);
  expect(wrapper.findComponent(CuratorSourceList).exists()).toBe(true);
});

it('InterpretationView moves focus to the heading when there is no such interpretation', async () => {
  fakeApi({ 'GET /interpretations/nope': failure(404, 'Такой трактовки нет') });
  await mountAt('/interpretations/nope', InterpretationView, { id: 'nope' });
  await flushPromises();
  expect(document.activeElement?.tagName).toBe('H1');
  expect(document.activeElement?.textContent).toBe('Такой трактовки нет');
});
