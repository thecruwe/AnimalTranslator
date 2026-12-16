<script setup lang="ts">
import { computed, useId } from 'vue';

const props = defineProps<{ label: string; hint?: string; error?: string; required?: boolean }>();
const id = useId();

/** Связывает поле с подписью, подсказкой и ошибкой. Вешается на само поле ввода. */
const field = computed(() => ({
  id,
  'aria-required': props.required,
  'aria-describedby': props.error || props.hint ? `${id}-note` : undefined,
}));
</script>

<template>
  <div class="field">
    <label :id="`${id}-label`" :for="id">{{ label }}</label>
    <!-- field — полю ввода, labelId — компонентам без обычного input -->
    <slot :field="field" :label-id="`${id}-label`" :invalid="!!error" />
    <p v-if="error" :id="`${id}-note`" class="small error">{{ error }}</p>
    <p v-else-if="hint" :id="`${id}-note`" class="small muted">{{ hint }}</p>
  </div>
</template>

<style scoped>
.field {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.25rem;
}

label {
  font-size: 0.875rem;
  font-weight: 600;
}

.error {
  color: var(--danger);
}
</style>
