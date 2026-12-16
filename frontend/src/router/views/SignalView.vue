<script setup lang="ts">
import { SignalForm } from '../../contexts/interpretationContext/public';
</script>

<template>
  <div class="page">
    <header class="stack">
      <h1 tabindex="-1">Что хочет сказать животное?</h1>
      <p class="prose muted">
        Выберите животное и отметьте, что заметили. Трактовка строится только по правилам с источниками, у каждого
        вида они свои.
      </p>
    </header>

    <SignalForm />
  </div>
</template>
