<script setup lang="ts">
import { computed } from 'vue'
import { SlidersHorizontal } from 'lucide-vue-next'
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from '../ui/sheet'
import UiSelect from '../ui/UiSelect.vue'
import {
  clearMoreArtifactFilters,
  moreArtifactFilterCount,
  SUBSTAT_KEYS,
  type ArtifactFilters,
} from '../../data/artifacts'
import { mainOptions, shortStat, statName } from '../../data/game'
import { t, locale } from '../../i18n'

const filters = defineModel<ArtifactFilters>({ required: true })
const open = defineModel<boolean>('open', { default: false })
const count = computed(() => moreArtifactFilterCount(filters.value))
const mainStats = computed(() => [
  { value: '', label: t('artifactAny') },
  ...[...new Set(['hp', 'atk', ...Object.values(mainOptions).flat()])]
    .sort((a, b) => statName(a).localeCompare(statName(b), locale.value))
    .map((key) => ({ value: key, label: statName(key) })),
])
const levels = Array.from({ length: 21 }, (_, value) => ({ value, label: `+${value}` }))
const lineOptions = computed(() => [
  { value: 0, label: t('artifactAny') },
  ...[1, 2, 3, 4].map((value) => ({ value, label: String(value) })),
])
const lockOptions = computed(() => [
  { value: 'all', label: t('artifactAny') },
  { value: 'locked', label: t('weaponLocked') },
  { value: 'unlocked', label: t('weaponUnlocked') },
])
const equipOptions = computed(() => [
  { value: 'all', label: t('artifactAny') },
  { value: 'equipped', label: t('weaponEquipped') },
  { value: 'free', label: t('weaponUnequipped') },
])
function onMinimum(value: number) {
  filters.value.levelMin = value
  filters.value.levelMax = Math.max(value, filters.value.levelMax)
}
function onMaximum(value: number) {
  filters.value.levelMax = value
  filters.value.levelMin = Math.min(value, filters.value.levelMin)
}
</script>

<template>
  <Sheet v-model:open="open">
    <SheetTrigger as-child>
      <button
        type="button"
        class="relic-more-button"
        :class="{ active: count > 0 }"
        :aria-label="t('artifactMoreTitle')"
      >
        <SlidersHorizontal :size="16" aria-hidden="true" />{{ t('artifactMore')
        }}<span v-if="count" class="relic-more-count">{{ count }}</span>
      </button>
    </SheetTrigger>
    <SheetContent class="relic-filter-sheet" side="right" :close-label="t('close')">
      <header class="relic-sheet-header">
        <SheetTitle>{{ t('artifactMoreTitle') }}</SheetTitle><SheetDescription>{{
          t('artifactMoreHint')
        }}</SheetDescription>
      </header>
      <div class="relic-sheet-body">
        <div>
          <label for="artifact-main-stat">{{ t('artifactMain') }}</label><UiSelect
            id="artifact-main-stat"
            v-model="filters.mainStat"
            :options="mainStats"
          />
        </div>
        <fieldset class="relic-substat-filters">
          <legend>{{ t('artifactSubstats') }}</legend>
          <p class="muted">{{ t('artifactSubstatsHint') }}</p>
          <label v-for="key in SUBSTAT_KEYS" :key="key"
            ><input v-model="filters.substats" type="checkbox" :value="key" />{{
              shortStat(key)
            }}</label
          >
        </fieldset>
        <div>
          <label for="artifact-lines">{{ t('artifactLines') }}</label><UiSelect
            id="artifact-lines"
            v-model="filters.lines"
            :options="lineOptions"
          />
        </div>
        <div class="relic-sheet-pair">
          <div>
            <label for="artifact-level-min">{{ t('artifactMinimum') }}</label><UiSelect
              id="artifact-level-min"
              :model-value="filters.levelMin"
              :options="levels"
              @update:model-value="onMinimum"
            />
          </div>
          <div>
            <label for="artifact-level-max">{{ t('artifactMaximum') }}</label><UiSelect
              id="artifact-level-max"
              :model-value="filters.levelMax"
              :options="levels"
              @update:model-value="onMaximum"
            />
          </div>
        </div>
        <div class="relic-sheet-pair">
          <div>
            <label for="artifact-lock">{{ t('weaponLock') }}</label><UiSelect
              id="artifact-lock"
              v-model="filters.lock"
              :options="lockOptions"
            />
          </div>
          <div>
            <label for="artifact-equipped">{{ t('weaponStatus') }}</label><UiSelect
              id="artifact-equipped"
              v-model="filters.equipped"
              :options="equipOptions"
            />
          </div>
        </div>
      </div>
      <footer class="relic-sheet-footer">
        <button
          type="button"
          class="secondary"
          @click="filters = clearMoreArtifactFilters(filters)"
        >
          {{ t('artifactClearMore') }}</button><SheetClose as-child
          ><button type="button" class="primary">{{ t('artifactDone') }}</button></SheetClose
        >
      </footer>
    </SheetContent>
  </Sheet>
</template>
