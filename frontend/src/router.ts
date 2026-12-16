import { nextTick, watch } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';
import { pendingRequests } from './shared/api/http';
import { focusHeading } from './shared/focusHeading';

/** Пока данные не загрузились, страница короткая и прокручивать её некуда. */
async function contentLoaded() {
  await new Promise<void>((resolve) => {
    if (pendingRequests.value === 0) return resolve();
    const stop = watch(pendingRequests, (count) => {
      if (count > 0) return;
      stop();
      resolve();
    });
  });
  await nextTick();
}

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
      // previous — ответ на тот же ввод до повтора: экран покажет, что изменилось
      props: ({ params, query }) => ({ id: params.id, previousId: query.previous }),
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
  async scrollBehavior(to, from, saved) {
    if (to.hash) return { el: to.hash };
    if (!saved) return to.path === from.path ? false : { top: 0 };
    await contentLoaded();
    return router.currentRoute.value === to && saved;
  },
});

router.afterEach((to, from) => {
  document.title = `${to.meta.title} — Переводчик животных`;

  // Экран результата делает это сам, когда загрузит ответ
  if (from.matched.length > 0 && to.path !== from.path) focusHeading();
});
