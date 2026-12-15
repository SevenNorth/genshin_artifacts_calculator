<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { icon } from '../data/game'
import type { Slot } from '../domain/types'
const props = defineProps<{
  kind: 'character' | 'weapon' | 'artifact'
  itemKey: string
  slot?: Slot
  ascension?: number
  rarity?: number
  label?: string
}>()
const failed = ref(false)
const src = computed(() => icon(props.kind, props.itemKey, props.slot, props.ascension))
watch(src, () => {
  failed.value = false
})
</script>
<template>
  <span class="game-icon" :class="`rarity-${rarity ?? 5}`">
    <img
      v-if="src && !failed"
      :src="src"
      alt=""
      width="96"
      height="96"
      loading="lazy"
      referrerpolicy="no-referrer"
      @error="failed = true"
    />
    <span v-else class="icon-fallback" aria-hidden="true">{{ label?.slice(0, 1) || '✦' }}</span>
  </span>
</template>
