import { nextTick } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      name: 'signal',
      component: () => import('./features/interpretation/SignalView.vue'),
      meta: { title: 'Ввод сигнала' },
    },
    {
      path: '/interpretations/:id',
      name: 'interpretation',
      component: () => import('./features/interpretation/InterpretationView.vue'),
      props: true,
      meta: { title: 'Результат' },
    },
    {
      path: '/adaptation',
      name: 'adaptation',
      component: () => import('./features/adaptation/AdaptationView.vue'),
      meta: { title: 'Адаптация' },
    },
    {
      path: '/curator',
      name: 'curator',
      component: () => import('./features/adaptation/CuratorView.vue'),
      meta: { title: 'Куратор' },
    },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  // Смена фильтра в адресе не должна прокручивать страницу
  scrollBehavior(to, from, saved) {
    if (to.hash) return { el: to.hash };
    return saved ?? (to.path === from.path ? false : { top: 0 });
  },
});

router.afterEach(async (to, from) => {
  document.title = `${to.meta.title} — Переводчик животных`;

  // Нажатая кнопка исчезла вместе с прежним экраном: ставим фокус в начало нового.
  // Экран результата делает это сам, когда загрузит ответ
  if (from.matched.length === 0 || to.path === from.path) return;
  await nextTick();
  document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true });
});
