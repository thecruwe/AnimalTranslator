<script setup lang="ts">
import { useId } from 'vue';

defineProps<{ label: string; hint?: string; error?: string }>();
const id = useId();
</script>

<template>
  <div class="field">
    <label :id="`${id}-label`" :for="id">{{ label }}</label>
    <!-- id — полю ввода, labelId — компонентам без обычного input -->
    <slot :id="id" :label-id="`${id}-label`" />
    <p v-if="error" class="small error">{{ error }}</p>
    <p v-else-if="hint" class="small muted">{{ hint }}</p>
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
  color: #b42318;
}
</style>
