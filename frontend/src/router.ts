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

router.afterEach((to) => {
  document.title = `${to.meta.title} — Переводчик животных`;
});
