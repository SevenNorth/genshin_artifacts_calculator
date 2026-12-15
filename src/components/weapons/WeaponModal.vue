<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { ArrowRight, Backpack, Lock, X } from 'lucide-vue-next'
import { displayStat, hasWeaponStats, weaponBaseStats } from '@gdt/game-data/stats'
import type { WeaponDetail } from '@gdt/game-data/details'
import { weaponDetail } from '../../data/details'
import { gameName, itemCellBackground, statName } from '../../data/game'
import { weaponLevelCap, type WeaponGroup } from '../../data/weapons'
import { locale, t } from '../../i18n'
import { Dialog, DialogContent, DialogTitle } from '../ui/dialog'
import GameIcon from '../GameIcon.vue'
import GameText from '../characters/GameText.vue'
import RefinementMarks from './RefinementMarks.vue'

const props = defineProps<{
  group: WeaponGroup | null
  selectedId: string
}>()
const emit = defineEmits<{ close: []; select: [id: string] }>()
const closeButton = ref<HTMLButtonElement>()
const selected = computed(
  () =>
    props.group?.rows.find((row) =>
      row.instances.some((weapon) => weapon.id === props.selectedId),
    ) ?? props.group?.best,
)
const equippedCopies = computed(
  () =>
    props.group?.rows.filter((row) => row.location).reduce((sum, row) => sum + row.count, 0) ?? 0,
)
const refinement = ref(1)
watch(
  selected,
  (row) => {
    if (row) refinement.value = row.refinement
  },
  { immediate: true },
)
const stats = computed(() => {
  const row = selected.value
  if (!row || !hasWeaponStats(row.key)) return null
  return Object.entries(weaponBaseStats(row))
    .sort(([a], [b]) => (a === 'baseAtk' ? -1 : b === 'baseAtk' ? 1 : a.localeCompare(b)))
    .map(([key, value]) => ({
      key,
      label: key === 'baseAtk' ? gameName('stats', 'baseAtk') : statName(key),
      text:
        displayStat(key, value).toLocaleString(locale.value, {
          maximumFractionDigits: key.endsWith('_') ? 1 : 0,
        }) + (key.endsWith('_') ? '%' : ''),
    }))
})
const text = shallowRef<WeaponDetail>()
const loading = ref(false),
  error = ref(''),
  retry = ref(0)
watch(
  [() => props.group?.key, locale, retry],
  async ([key], _, onCleanup) => {
    let cancelled = false
    onCleanup(() => {
      cancelled = true
    })
    text.value = undefined
    error.value = ''
    loading.value = !!key
    if (!key) return
    try {
      const found = await weaponDetail(key, locale.value)
      if (!cancelled) text.value = found
    } catch {
      if (!cancelled) error.value = t('weaponDetailsError')
    } finally {
      if (!cancelled) loading.value = false
    }
  },
  { immediate: true },
)
const passive = computed(
  () => text.value?.refinements[refinement.value - 1] ?? text.value?.refinements[0],
)
function onOpenChange(open: boolean) {
  if (!open) emit('close')
}
function onOpenAutoFocus(event: Event) {
  event.preventDefault()
  closeButton.value?.focus()
}
</script>

<template>
  <Dialog :open="!!group" @update:open="onOpenChange">
    <DialogContent
      class="armory-dialog"
      overlay-class="armory-dialog-overlay"
      :show-close-button="false"
      :aria-describedby="undefined"
      @open-auto-focus="onOpenAutoFocus"
    >
      <template v-if="group && selected">
        <header class="armory-dialog-header">
          <DialogTitle as="h1">{{ group.name }}</DialogTitle>
          <button
            ref="closeButton"
            type="button"
            class="icon-button"
            :aria-label="t('close')"
            @click="$emit('close')"
          >
            <X :size="20" />
          </button>
        </header>
        <div class="armory-dialog-body">
          <div class="armory-detail-identity">
            <GameIcon
              kind="weapon"
              :item-key="group.key"
              :ascension="selected.ascension"
              :rarity="group.rarity ?? 0"
              :style="itemCellBackground(group.rarity, true)"
              :label="group.name"
            />
            <div>
              <p>
                <span v-if="group.rarity" class="armory-detail-stars">{{
                  '★'.repeat(group.rarity)
                }}</span>
                {{ group.type ? gameName('weaponTypes', group.type) : t('missing') }}
              </p>
              <p class="armory-detail-level">
                <strong>R{{ selected.refinement }}</strong
                ><span aria-hidden="true">·</span
                ><span>Lv. {{ selected.level }}/{{ weaponLevelCap(selected) }}</span>
              </p>
              <p class="armory-detail-owner">
                <RefinementMarks :rank="selected.refinement" />
                <GameIcon
                  v-if="selected.location"
                  kind="character"
                  :item-key="selected.location"
                  :rarity="0"
                /><Backpack v-else :size="15" />{{ selected.ownerName || t('weaponUnequipped')
                }}<Lock v-if="selected.lock" :size="14" :aria-label="t('weaponLocked')" />
              </p>
              <p v-if="selected.exp !== null" class="muted">
                {{ t('exp') }} {{ selected.exp.toLocaleString(locale) }}
              </p>
            </div>
          </div>
          <section class="armory-detail-stats">
            <dl v-if="stats">
              <div v-for="stat in stats" :key="stat.key">
                <dt>{{ stat.label }}</dt>
                <dd>{{ stat.text }}</dd>
              </div>
            </dl>
            <p v-else class="muted">{{ t('weaponStatsUnavailable') }}</p>
            <p v-if="loading" role="status" class="muted">{{ t('weaponLoading') }}</p>
            <p v-else-if="error" role="alert" class="warning-text">
              {{ error }}
              <button type="button" class="text-button" @click="retry++">{{ t('retry') }}</button>
            </p>
            <template v-else-if="text">
              <div class="armory-passive-heading">
                <h2>{{ text.name || t('weaponPassive') }}</h2>
                <div
                  v-if="text.refinements.length > 1"
                  class="armory-refinement-toggle"
                  role="group"
                  :aria-label="t('weaponPassivePreview')"
                >
                  <button
                    v-for="rank in 5"
                    :key="rank"
                    type="button"
                    :aria-pressed="rank === refinement"
                    @click="refinement = rank"
                  >
                    R{{ rank }}
                  </button>
                </div>
              </div>
              <GameText v-if="passive" :text="passive" />
              <GameText v-if="text.lore" class="armory-lore muted" :text="text.lore" />
            </template>
            <p v-else class="muted">{{ t('noDetails') }}</p>
          </section>
          <ul
            v-if="group.refine"
            class="armory-refine-targets"
            :aria-label="t('weaponRefinable')"
            :title="t('weaponRefineHint')"
          >
            <li v-for="target in group.refine.targets" :key="target.id">
              <span>{{ target.ownerName }}</span><span
                >R{{ target.from }} <ArrowRight :size="12" /> R{{ target.to }}</span
              >
            </li>
          </ul>
          <p class="armory-copy-summary">
            <span>{{ t('weaponCopies', { count: group.count }) }}</span
            ><span v-if="equippedCopies">{{
              t('weaponEquippedCopies', { count: equippedCopies })
            }}</span>
          </p>
          <section class="armory-copy-list" :aria-label="t('weaponAllCopies')">
            <button
              v-for="row in group.rows"
              :key="row.id"
              type="button"
              :aria-pressed="row.id === selected.id"
              @click="$emit('select', row.id)"
            >
              <span class="armory-copy-level">Lv. {{ row.level }}/{{ weaponLevelCap(row) }}</span
              ><span>R{{ row.refinement }}</span
              ><RefinementMarks :rank="row.refinement" small />
              <Lock v-if="row.lock" :size="13" :aria-label="t('weaponLocked')" /><span
                v-else
                class="armory-copy-lock-space"
              ></span>
              <GameIcon
                v-if="row.location"
                kind="character"
                :item-key="row.location"
                :rarity="0"
              /><span>{{ row.ownerName || t('weaponUnequipped') }}</span
              ><span v-if="row.count > 1" class="armory-copy-count">×{{ row.count }}</span>
            </button>
          </section>
        </div>
      </template>
    </DialogContent>
  </Dialog>
</template>
