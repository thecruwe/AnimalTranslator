import { defineStore } from 'pinia';
import { ref } from 'vue';
import type { Interpretation } from '../../domain/types';

/** Черновик сигнала: сохраняется, пока пользователь смотрит результат и другие разделы. */
export const useSignalStore = defineStore('signal', () => {
  const speciesId = ref<string | null>(null);
  const features = ref<string[]>([]);
  const text = ref('');

  /** У каждого вида свой словарь, поэтому отмеченные признаки при смене вида не переносятся. */
  function selectSpecies(id: string | null) {
    if (id === speciesId.value) return;
    speciesId.value = id;
    features.value = [];
  }

  /** Возвращает в форму то, что было введено для готовой трактовки. */
  function restore({ species, input }: Interpretation) {
    speciesId.value = species.id;
    features.value = [...input.features];
    text.value = input.text ?? '';
  }

  return { speciesId, features, text, selectSpecies, restore };
});
