<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { Backpack, Lock } from 'lucide-vue-next'
import { displayStat, hasWeaponStats, weaponBaseStats } from '@gdt/game-data/stats'
import type { WeaponDetail } from '@gdt/game-data/details'
import type { Weapon } from '../../domain/types'
import { weaponDetail } from '../../data/details'
import { gameName, itemCellBackground, statName, weaponInfo } from '../../data/game'
import { weaponLevelCap } from '../../data/weapons'
import { locale, t } from '../../i18n'
import GameIcon from '../GameIcon.vue'
import GameText from '../characters/GameText.vue'
import RefinementMarks from './RefinementMarks.vue'

const props = defineProps<{ weapon: Weapon; exp?: number | null }>()
const info = computed(() => weaponInfo(props.weapon.key))
const refinement = ref(props.weapon.refinement)
watch(() => props.weapon, (weapon) => { refinement.value = weapon.refinement })
const stats = computed(() => {
  if (!hasWeaponStats(props.weapon.key)) return null
  return Object.entries(weaponBaseStats(props.weapon))
    .sort(([a], [b]) => (a === 'baseAtk' ? -1 : b === 'baseAtk' ? 1 : a.localeCompare(b)))
    .map(([key, value]) => ({
      key,
      label: key === 'baseAtk' ? gameName('stats', 'baseAtk') : statName(key),
      text: displayStat(key, value).toLocaleString(locale.value, {
        maximumFractionDigits: key.endsWith('_') ? 1 : 0,
      }) + (key.endsWith('_') ? '%' : ''),
    }))
})
const text = shallowRef<WeaponDetail>()
const loading = ref(false)
const error = ref('')
const retry = ref(0)
watch(
  [() => props.weapon.key, locale, retry],
  async ([key, language], _, onCleanup) => {
    let cancelled = false
    onCleanup(() => { cancelled = true })
    text.value = undefined
    error.value = ''
    loading.value = true
    try {
      const found = await weaponDetail(key, language)
      if (!cancelled) text.value = found
    } catch {
      if (!cancelled) error.value = t('weaponDetailsError')
    } finally {
      if (!cancelled) loading.value = false
    }
  },
  { immediate: true },
)
const passive = computed(() => text.value?.refinements[refinement.value - 1] ?? text.value?.refinements[0])
</script>

<template>
  <div class="armory-detail-identity">
    <GameIcon
      kind="weapon"
      :item-key="weapon.key"
      :ascension="weapon.ascension"
      :rarity="info?.rarity ?? 0"
      :style="itemCellBackground(info?.rarity ?? null, true)"
      :label="gameName('weapons', weapon.key)"
    />
    <div>
      <p>
        <span v-if="info?.rarity" class="armory-detail-stars">{{ '★'.repeat(info.rarity) }}</span>
        {{ info?.type ? gameName('weaponTypes', info.type) : t('missing') }}
      </p>
      <p class="armory-detail-level">
        <strong>R{{ weapon.refinement }}</strong><span aria-hidden="true">·</span>
        <span>Lv. {{ weapon.level }}/{{ weaponLevelCap({ ...weapon, maxLevel: info?.maxLevel }) }}</span>
      </p>
      <p class="armory-detail-owner">
        <RefinementMarks :rank="weapon.refinement" />
        <GameIcon v-if="weapon.location" kind="character" :item-key="weapon.location" :rarity="0" />
        <Backpack v-else :size="15" />
        {{ weapon.location ? gameName('characters', weapon.location) : t('weaponUnequipped') }}
        <Lock v-if="weapon.lock" :size="14" :aria-label="t('weaponLocked')" />
      </p>
      <p v-if="exp != null" class="muted">{{ t('exp') }} {{ exp.toLocaleString(locale) }}</p>
    </div>
  </div>
  <section class="armory-detail-stats">
    <dl v-if="stats">
      <div v-for="stat in stats" :key="stat.key"><dt>{{ stat.label }}</dt><dd>{{ stat.text }}</dd></div>
    </dl>
    <p v-else class="muted">{{ t('weaponStatsUnavailable') }}</p>
    <p v-if="loading" role="status" class="muted">{{ t('weaponLoading') }}</p>
    <p v-else-if="error" role="alert" class="warning-text">
      {{ error }}<button type="button" class="text-button" @click="retry++">{{ t('retry') }}</button>
    </p>
    <template v-else-if="text">
      <div class="armory-passive-heading">
        <h2>{{ text.name || t('weaponPassive') }}</h2>
        <div v-if="text.refinements.length > 1" class="armory-refinement-toggle" role="group" :aria-label="t('weaponPassivePreview')">
          <button v-for="rank in 5" :key="rank" type="button" :aria-pressed="rank === refinement" @click="refinement = rank">R{{ rank }}</button>
        </div>
      </div>
      <GameText v-if="passive" :text="passive" />
      <GameText v-if="text.lore" class="armory-lore muted" :text="text.lore" />
    </template>
    <p v-else class="muted">{{ t('noDetails') }}</p>
  </section>
</template>
