<script setup lang="ts">
import { computed } from 'vue'
import { gameTextLines } from '@gdt/game-data/details'
const props = defineProps<{ text: string }>()
const lines = computed(() => gameTextLines(props.text))
</script>
<template>
  <div class="game-description">
    <p v-for="(line, i) in lines" :key="i">
      <template v-for="(run, j) in line" :key="j"
        ><span :class="{ 'game-description-highlight': run.color }">{{ run.text }}</span></template
      ><br v-if="!line.length" />
    </p>
  </div>
</template>
