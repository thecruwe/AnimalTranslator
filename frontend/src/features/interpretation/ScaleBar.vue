<script setup lang="ts">
/** Полоса уверенности. Шкала всегда от 0 до 1, поэтому полосы разных трактовок можно сравнивать на глаз. */
defineProps<{ value: number; threshold: number; ceiling: number }>();

const percent = (value: number) => `${value * 100}%`;
</script>

<template>
  <div class="scale" aria-hidden="true">
    <div class="track">
      <div class="beyond" :style="{ left: percent(ceiling) }" />
      <div class="fill" :style="{ width: percent(value) }" />
    </div>
    <div class="mark" :style="{ left: percent(threshold) }" />
    <div class="mark ceiling" :style="{ left: percent(ceiling) }" />
  </div>
</template>

<style scoped>
.scale {
  position: relative;
}

.track {
  position: relative;
  height: var(--scale-height, 0.875rem);
  overflow: hidden;
  border-radius: 999px;
  background: var(--track);
}

.fill {
  position: absolute;
  inset: 0 auto 0 0;
  background: var(--primary);
}

/* Выше потолка уверенность подняться не может */
.beyond {
  position: absolute;
  inset: 0 0 0 auto;
  background: repeating-linear-gradient(135deg, #766c8d 0 2px, #f3f0f7 2px 6px);
}

.mark {
  position: absolute;
  top: -3px;
  bottom: -3px;
  width: 2px;
  margin-left: -1px;
  background: var(--muted);
  /* Светлая кайма отделяет отметку от заполненной части */
  box-shadow: 0 0 0 1px #fff;
}

.mark.ceiling {
  background: var(--ink);
}
</style>
