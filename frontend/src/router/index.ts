import { nextTick, watch } from 'vue';
import { createRouter, createWebHistory } from 'vue-router';
import { pendingRequests } from '../infra/api/http';
import { focusHeading } from '../utils/focus';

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
      component: () => import('./views/SignalView.vue'),
      meta: { title: 'Ввод сигнала' },
    },
    {
      path: '/interpretations/:id',
      name: 'interpretation',
      component: () => import('./views/InterpretationView.vue'),
      // previous — ответ на тот же ввод до повтора: экран покажет, что изменилось
      props: ({ params, query }) => ({ id: params.id, previousId: query.previous }),
      meta: { title: 'Результат' },
    },
    {
      path: '/adaptation',
      name: 'adaptation',
      component: () => import('./views/AdaptationView.vue'),
      meta: { title: 'Адаптация' },
    },
    {
      path: '/curator',
      name: 'curator',
      component: () => import('./views/CuratorView.vue'),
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
