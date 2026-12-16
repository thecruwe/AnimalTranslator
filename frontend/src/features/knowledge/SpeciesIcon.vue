<script setup lang="ts">
defineProps<{ speciesId: string }>();
</script>

<template>
  <svg
    viewBox="0 0 48 48"
    fill="none"
    stroke="currentColor"
    stroke-width="2.25"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <template v-if="speciesId === 'cat'">
      <path d="M9 7l9 7a20 20 0 0 1 12 0l9-7v19c0 8-6 15-15 15S9 34 9 26z" />
      <path d="M18 24v2M30 24v2M22.5 31h3L24 32.5zM24 32.5V35M4 29l7 1M4 35l7-2M44 29l-7 1M44 35l-7-2" />
    </template>
    <template v-else-if="speciesId === 'dog'">
      <path d="M15 10c5-3 13-3 18 0v17c0 8-3 14-9 14s-9-6-9-14z" />
      <path d="M15 10C9 8 5 13 5 20c0 5 1 9 4 9s6-5 6-10M33 10c6-2 10 3 10 10 0 5-1 9-4 9s-6-5-6-10" />
      <path d="M20 21v2M28 21v2M21.5 29h5L24 32zM24 32v3" />
    </template>
    <template v-else-if="speciesId === 'chicken'">
      <path d="M14 42c1-6 0-10-1-15-2-9 3-15 10-15s11 5 11 11c0 8 2 13 6 19z" />
      <path d="M15 14c-3-2-2-7 2-6 0-4 6-5 7-1 3-3 8 0 6 5" />
      <path d="M13 21l-8 4 8 3M14 29c-3 2-3 7 0 7s3-4 2-6M22 20v2" />
    </template>
    <template v-else-if="speciesId === 'horse'">
      <path d="M27 5l-1 6c-6 2-9 6-11 11L7 33c-2 3 1 8 5 7 3 0 5-2 7-4l7-4c1 4 0 7-2 10h17c1-14-1-27-12-32z" />
      <path d="M22 18v2M11 34v.5M31 12c5 5 7 12 7 20" />
    </template>
  </svg>
</template>

<style scoped>
svg {
  display: block;
  width: 3rem;
  height: 3rem;
}
</style>
