import { nextTick } from 'vue';

/** Экран сменил содержимое: ставим фокус в его начало, иначе он остаётся на исчезнувшей кнопке. */
export async function focusHeading() {
  await nextTick();
  document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true });
}
