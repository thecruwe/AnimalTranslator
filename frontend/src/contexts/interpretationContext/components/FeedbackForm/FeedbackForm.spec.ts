import { flushPromises } from '@vue/test-utils';
import { expect, it } from 'vitest';
import { failure, fakeApi, mountAt, PARAMS } from '@/testing';
import FeedbackForm from './index.vue';

async function sendFeedback(answer: unknown) {
  fakeApi({ 'POST /interpretations/i1/feedback': answer });
  const { wrapper } = await mountAt('/interpretations/i1', FeedbackForm, {
    interpretationId: 'i1',
    ruleId: 'r1',
    interpretation: 'Ей хорошо',
    speciesId: 'cat',
    limits: PARAMS.multiplier,
    repeating: false,
    repeatError: '',
  });
  await wrapper.get('button').trigger('click');
  await wrapper.get('form').trigger('submit');
  await flushPromises();
  return wrapper;
}

it('replaces the form with a note when the feedback already exists', async () => {
  const wrapper = await sendFeedback(failure(409, 'Отзыв на эту трактовку уже есть'));
  expect(wrapper.find('form').exists()).toBe(false);
  expect(wrapper.text()).toContain('Вы уже ответили на эту трактовку');
  expect(wrapper.text()).not.toContain('Отзыв не отправлен');
  expect(document.activeElement?.textContent).toContain('Вы уже ответили');
});

it('keeps the form after other errors', async () => {
  const wrapper = await sendFeedback(failure(500, 'Сбой'));
  expect(wrapper.find('form').exists()).toBe(true);
  expect(wrapper.text()).toContain('Отзыв не отправлен. Сбой');
});
