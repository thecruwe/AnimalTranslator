import { flushPromises } from '@vue/test-utils';
import { expect, it, vi } from 'vitest';
import { mountAt } from '@/testing';
import EventJournal from './index.vue';

const event = (id: string, seq: number) => ({
  id,
  seq,
  type: 'reset_all',
  before: { multipliers: [], curatorBatchIds: [] },
  after: null,
  reason: 'Сброс',
  createdAt: '2026-12-17T10:00:00Z',
  speciesId: null,
  rule: null,
});

it('scrolls to the event only when the highlighted event changes', async () => {
  const scroll = vi.fn();
  Element.prototype.scrollIntoView = scroll;
  const { wrapper } = await mountAt('/adaptation', EventJournal, {
    events: [event('e2', 2), event('e1', 1)],
    speciesNames: {},
    highlightedId: 'e1',
  });
  await flushPromises();
  expect(scroll).toHaveBeenCalledTimes(1);

  await wrapper.setProps({ events: [event('e3', 3), event('e2', 2), event('e1', 1)] });
  await flushPromises();
  expect(scroll).toHaveBeenCalledTimes(1);

  await wrapper.setProps({ highlightedId: 'e2' });
  await flushPromises();
  expect(scroll).toHaveBeenCalledTimes(2);
});
