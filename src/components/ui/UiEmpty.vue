<script setup lang="ts">
// Adapted from teyvat.me-tracker's UiEmpty.vue (MIT, copyright 2026 tawan475).
defineProps<{ title: string; body?: string }>()
</script>
<template>
  <div class="ui-empty">
    <div v-if="$slots.icon" class="ui-empty-icon"><slot name="icon" /></div>
    <h2>{{ title }}</h2>
    <p v-if="body">{{ body }}</p>
    <div v-if="$slots.default" class="ui-empty-actions"><slot /></div>
  </div>
</template>
