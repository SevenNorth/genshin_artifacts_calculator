<script setup lang="ts">
defineProps<{ rank: number; small?: boolean }>()
</script>

<template>
  <span class="armory-refinement-marks" :class="{ small }" aria-hidden="true">
    <span v-for="step in 5" :key="step" :class="{ filled: step <= rank }" />
  </span>
</template>
