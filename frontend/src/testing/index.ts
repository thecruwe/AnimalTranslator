import { enableAutoUnmount, mount } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, vi } from 'vitest';
import type { Component } from 'vue';
import { createMemoryHistory, createRouter } from 'vue-router';
import { primeVue } from '@/infra/primevue';

enableAutoUnmount(afterEach);

type Answer = { status?: number; body: unknown };

/** Подменяет fetch. Ключ — «GET /species», ответ можно задержать промисом или поменять по ходу теста. */
export function fakeApi(answers: Record<string, unknown>) {
  const calls: string[] = [];
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const key = `${init?.method ?? 'GET'} ${url.replace(/^\/api/, '').replace(/\?limit=\d+/, '')}`;
    calls.push(key);
    if (!(key in answers)) throw new Error(`Нет ответа для ${key}`);
    const answer = await answers[key];
    const { status = 200, body } = isAnswer(answer) ? answer : { body: answer };
    return new Response(JSON.stringify(body), { status });
  });
  return { answers, calls };
}

const isAnswer = (value: unknown): value is Answer => typeof value === 'object' && value !== null && 'body' in value;

/** Ответ, который придёт, когда скажет тест. */
export function lateAnswer() {
  let resolve!: (value: unknown) => void;
  const promise = new Promise<unknown>((r) => (resolve = r));
  return { promise, resolve };
}

export const failure = (status: number, message: string): Answer => ({
  status,
  body: { statusCode: status, message, details: [] },
});

/** Роутер с теми же именами маршрутов, но без страниц: проверяем адрес, а не соседний экран. */
export async function mountAt(url: string, component: Component, props: Record<string, unknown> = {}) {
  const page = { render: () => null };
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'signal', component: page },
      { path: '/interpretations/:id', name: 'interpretation', component: page },
      { path: '/adaptation', name: 'adaptation', component: page },
      { path: '/curator', name: 'curator', component: page },
    ],
  });
  await router.push(url);
  // Нужны компонентам, а в jsdom их нет
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
  document.body.innerHTML = '<main id="app"></main>';
  const wrapper = mount(component, {
    props,
    attachTo: '#app',
    global: { plugins: [createPinia(), router, primeVue] },
  });
  return { wrapper, router };
}

export const SPECIES = [
  { id: 'cat', name: 'Кошка', latinName: 'Felis catus', ruleCount: 1 },
  { id: 'dog', name: 'Собака', latinName: 'Canis familiaris', ruleCount: 1 },
];

export const PARAMS = {
  confidenceCeiling: { A: 0.9, B: 0.7, C: 0.5 },
  sourceBonus: { perSource: 0.05, max: 0.1 },
  featureWeight: { required: 1, supporting: 0.5 },
  contextPenalty: 0.5,
  multiplier: { min: 0.5, max: 1.5 },
  feedbackStep: 0.2,
  insufficientDataThreshold: 0.25,
  confidenceGrade: { high: 0.6, medium: 0.4 },
};
