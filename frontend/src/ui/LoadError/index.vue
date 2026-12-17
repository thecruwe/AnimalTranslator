<script setup lang="ts">
import Button from 'primevue/button';
import Message from 'primevue/message';

defineProps<{
  message: string;
  loading?: boolean;
  /** Не удалась повторная загрузка: прежние данные остались на экране */
  stale?: boolean;
}>();
defineEmits<{ retry: [] }>();
</script>

<template>
  <Message severity="error" icon="pi pi-exclamation-circle">
    <div class="content">
      <span><template v-if="stale">Обновить данные не удалось, показаны прежние. </template>{{ message }}</span>
      <Button
        label="Повторить"
        icon="pi pi-refresh"
        severity="danger"
        variant="outlined"
        size="small"
        :loading="loading"
        @click="$emit('retry')"
      />
    </div>
  </Message>
</template>

<style scoped>
.content {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem 1rem;
}
</style>
