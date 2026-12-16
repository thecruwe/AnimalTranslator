import { nextTick } from 'vue';

/** Экран сменил содержимое: ставим фокус в его начало, иначе он остаётся на исчезнувшей кнопке. */
export async function focusHeading() {
  await nextTick();
  document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true });
}

/** На время запроса кнопка отключается и теряет фокус. Возвращает функцию, которая после ошибки вернёт его обратно. */
export function rememberFocus() {
  const button = document.activeElement;
  return async () => {
    await nextTick();
    if (document.activeElement === document.body && button instanceof HTMLElement) button.focus();
  };
}
