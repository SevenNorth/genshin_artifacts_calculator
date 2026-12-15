<script setup lang="ts">
import { Lock } from 'lucide-vue-next'
import { computed, ref, watch } from 'vue'
import { icon, itemCellBackground } from '../../data/game'
import { weaponLevelCap, type WeaponRow } from '../../data/weapons'
import { t } from '../../i18n'

const props = defineProps<{ row: WeaponRow; selected?: boolean }>()
defineEmits<{ open: [] }>()
const failed = ref(false)
const source = computed(() => icon('weapon', props.row.key, undefined, props.row.ascension))
watch(source, () => {
  failed.value = false
})
const star =
  'M12 1.8l2.95 6.6 7.2.75-5.4 4.85 1.53 7.08L12 17.4l-6.28 3.68 1.53-7.08-5.4-4.85 7.2-.75z'
</script>

<template>
  <button
    type="button"
    class="armory-tile"
    :class="{ selected }"
    aria-haspopup="dialog"
    :aria-label="t('weaponDetail', { name: row.name })"
    :title="`${row.name} / R${row.refinement} / Lv. ${row.level}/${weaponLevelCap(row)} / ${row.ownerName || t('weaponUnequipped')} / ${t('weaponCopies', { count: row.count })}`"
    @click="$emit('open')"
  >
    <span class="armory-tile-cell" :style="itemCellBackground(row.rarity)" aria-hidden="true">
      <img
        v-if="source && !failed"
        :src="source"
        alt=""
        class="armory-tile-image"
        loading="lazy"
        decoding="async"
        @error="failed = true"
      />
      <span v-else class="armory-tile-fallback">{{ row.name.slice(0, 1) }}</span>
      <span class="armory-tile-refinement">{{ row.refinement }}</span>
      <Lock v-if="row.lock" :size="12" class="armory-tile-lock" :aria-label="t('weaponLocked')" />
      <img
        v-if="row.location"
        :src="icon('character', row.location)"
        class="armory-tile-owner"
        :alt="row.ownerName"
        loading="lazy"
      />
      <span v-if="row.rarity" class="armory-tile-stars"
        ><svg v-for="step in row.rarity" :key="step" viewBox="0 0 24 24">
          <path :d="star" fill="#ffcc32" stroke="#db940d" stroke-width="0.8" /></svg
      ></span>
      <span class="armory-tile-curl" />
      <span class="armory-tile-footer" :class="{ stacked: row.count > 1 }"
        ><span>Lv. {{ row.level }}</span
        ><span v-if="row.count > 1">×{{ row.count }}</span></span
      >
    </span>
  </button>
</template>
