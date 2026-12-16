import { nextTick } from 'vue';

/** На время запроса кнопка отключается и теряет фокус. Возвращает функцию, которая после ошибки вернёт его обратно. */
export function rememberFocus() {
  const button = document.activeElement;
  return async () => {
    await nextTick();
    if (document.activeElement === document.body && button instanceof HTMLElement) button.focus();
  };
}
