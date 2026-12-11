<script setup lang="ts">
// Adapted from teyvat.me-tracker's UiPanel.vue (MIT, copyright 2026 tawan475).
// Local version keeps only title/actions/body; no sticky toolbar dependency.
defineProps<{ title?: string; flush?: boolean }>()
</script>
<template>
  <section class="panel ui-panel">
    <header v-if="title || $slots.actions" class="ui-panel-header">
      <h2 v-if="title">{{ title }}</h2>
      <div v-if="$slots.actions"><slot name="actions" /></div>
    </header>
    <div :class="flush ? '' : 'ui-panel-body'"><slot /></div>
  </section>
</template>
