<script setup lang="ts">
import { Lock } from 'lucide-vue-next'
import type { Weapon } from '../../domain/types'
import { weaponInfo, gameName, itemCellBackground, icon } from '../../data/game'
import GameIcon from '../GameIcon.vue'
defineProps<{ weapon: Weapon }>()
</script>
<template>
  <span class="optimizer-weapon-art">
    <GameIcon
      kind="weapon"
      :item-key="weapon.key"
      :ascension="weapon.ascension"
      :rarity="weaponInfo(weapon.key)?.rarity"
      :label="gameName('weapons', weapon.key)"
      :style="{
        ...itemCellBackground(weaponInfo(weapon.key)?.rarity ?? null),
        backgroundSize: '100% 106px, auto',
      }"
    />
    <span class="optimizer-weapon-refinement">{{ weapon.refinement }}</span>
    <Lock v-if="weapon.lock" :size="12" class="optimizer-weapon-lock" aria-label="已锁定" />
    <img
      v-if="weapon.location"
      :src="icon('character', weapon.location)"
      class="optimizer-weapon-owner"
      :alt="gameName('characters', weapon.location)"
      loading="lazy"
    />
    <span class="optimizer-weapon-level">Lv. {{ weapon.level }}</span>
  </span>
</template>
