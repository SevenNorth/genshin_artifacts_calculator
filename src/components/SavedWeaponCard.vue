<script setup lang="ts">
import { computed } from 'vue'
import { displayStat, hasWeaponStats, weaponBaseStats } from '@gdt/game-data/stats'
import type { Weapon } from '../domain/types'
import { gameName, statName, weaponInfo } from '../data/game'
import GameIcon from './GameIcon.vue'
const props = defineProps<{ weapon: Weapon | null }>()
const stats = computed(() => {
  if (!props.weapon || !hasWeaponStats(props.weapon.key)) return null
  return Object.entries(weaponBaseStats(props.weapon)).map(([key, value]) => ({
    key, label: key === 'baseAtk' ? gameName('stats', 'baseAtk') : statName(key),
    value: displayStat(key, value).toLocaleString('zh-CN', { maximumFractionDigits: key.endsWith('_') ? 1 : 0 }) + (key.endsWith('_') ? '%' : ''),
  }))
})
</script>
<template>
  <section class="saved-weapon-card panel" aria-label="收藏武器">
    <template v-if="weapon">
      <div class="saved-weapon-art" :class="`rarity-${weaponInfo(weapon.key)?.rarity ?? 5}`">
        <GameIcon kind="weapon" :item-key="weapon.key" :ascension="weapon.ascension" :rarity="weaponInfo(weapon.key)?.rarity" />
      </div>
      <div class="saved-weapon-content">
        <strong>{{ gameName('weapons', weapon.key) }}</strong>
        <span class="muted">Lv. {{ weapon.level }} · 精炼 {{ weapon.refinement }} 阶</span>
        <dl v-if="stats"><div v-for="stat in stats" :key="stat.key"><dt>{{ stat.label }}</dt><dd>{{ stat.value }}</dd></div></dl>
        <p v-else class="muted">缺少武器数值</p>
      </div>
    </template>
    <p v-else class="saved-weapon-content muted">未装备武器</p>
  </section>
</template>
