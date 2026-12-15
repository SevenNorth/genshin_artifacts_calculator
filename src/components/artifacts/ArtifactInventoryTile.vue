<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Lock } from 'lucide-vue-next'
import type { ArtifactRow } from '../../data/artifacts'
import { icon, itemCellBackground } from '../../data/game'
import { t } from '../../i18n'

const props = defineProps<{ row: ArtifactRow }>()
defineEmits<{ open: [id: string] }>()
const failed = ref(false)
const source = computed(() =>
  icon('artifact', props.row.artifact.setKey, props.row.artifact.slotKey),
)
watch(source, () => {
  failed.value = false
})
const star =
  'M12 1.8l2.95 6.6 7.2.75-5.4 4.85 1.53 7.08L12 17.4l-6.28 3.68 1.53-7.08-5.4-4.85 7.2-.75z'
</script>

<template>
  <button
    type="button"
    class="armory-tile relic-tile"
    aria-haspopup="dialog"
    :aria-label="t('artifactOpen', { name: row.name, level: row.artifact.level })"
    :title="`${row.setName} / ${t(row.artifact.slotKey)} / +${row.artifact.level} / CV ${row.cv.toFixed(1)} / RV ${row.rv}%`"
    @click="$emit('open', row.id)"
  >
    <span
      class="armory-tile-cell"
      :style="itemCellBackground(row.artifact.rarity)"
      aria-hidden="true"
    >
      <img
        v-if="source && !failed"
        :src="source"
        alt=""
        class="armory-tile-image"
        loading="lazy"
        @error="failed = true"
      /><span v-else class="armory-tile-fallback">{{ row.name.slice(0, 1) }}</span>
      <Lock v-if="row.artifact.lock" class="relic-tile-lock" :size="12" />
      <img
        v-if="row.artifact.location"
        :src="icon('character', row.artifact.location)"
        alt=""
        class="armory-tile-owner"
        loading="lazy"
      />
      <span class="armory-tile-stars"
        ><svg v-for="step in row.artifact.rarity" :key="step" viewBox="0 0 24 24">
          <path :d="star" fill="#ffcc32" stroke="#db940d" stroke-width="0.8" /></svg
      ></span>
      <span class="armory-tile-curl" /><span class="armory-tile-footer stacked"
        ><span>+{{ row.artifact.level }}</span
        ><span>{{ row.cv.toFixed(1) }}</span></span
      >
    </span>
  </button>
</template>
