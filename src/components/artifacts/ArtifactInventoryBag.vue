<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import type { ArtifactRow } from '../../data/artifacts'
import { t } from '../../i18n'
import ArtifactInventoryTile from './ArtifactInventoryTile.vue'

const props = defineProps<{ rows: readonly ArtifactRow[] }>()
const emit = defineEmits<{ open: [id: string] }>()
const batchSize = 80
const shown = ref(batchSize)
let frame = 0
let timer: ReturnType<typeof setTimeout> | undefined

function cancel() {
  cancelAnimationFrame(frame)
  clearTimeout(timer)
  frame = 0
  timer = undefined
}

function schedule() {
  if (shown.value >= props.rows.length) return
  // Yield through a paint before mounting another batch of tiles.
  frame = requestAnimationFrame(() => {
    frame = 0
    timer = setTimeout(() => {
      timer = undefined
      shown.value = Math.min(shown.value + batchSize, props.rows.length)
      schedule()
    }, 0)
  })
}

watch(
  () => props.rows,
  () => {
    cancel()
    shown.value = batchSize
    schedule()
  },
  { immediate: true },
)
onBeforeUnmount(cancel)

const sections = computed(() => {
  const groups = new Map<number, { total: number; pieces: ArtifactRow[] }>()
  props.rows.forEach((row, index) => {
    const rarity = row.artifact.rarity
    let group = groups.get(rarity)
    if (!group) {
      group = { total: 0, pieces: [] }
      groups.set(rarity, group)
    }
    group.total++
    if (index < shown.value) group.pieces.push(row)
  })
  return [...groups].sort(([a], [b]) => b - a)
})
</script>

<template>
  <div class="relic-bag" :aria-busy="shown < rows.length">
    <section v-for="[rarity, group] in sections" :key="rarity">
      <h2>
        <span :class="`armory-rarity-${rarity}`">{{ rarity }}★</span
        ><span class="muted">{{ group.total }}</span>
      </h2>
      <div class="relic-tile-grid">
        <ArtifactInventoryTile
          v-for="row in group.pieces"
          :key="row.id"
          v-memo="[row]"
          :row="row"
          @open="emit('open', $event)"
        />
      </div>
    </section>
    <p v-if="shown < rows.length" class="muted" role="status">
      {{ t('artifactRendering', { shown, total: rows.length }) }}
    </p>
  </div>
</template>
