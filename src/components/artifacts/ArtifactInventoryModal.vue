<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { SetDetail } from '@gdt/game-data/details'
import { ArrowLeft, ArrowRight, X } from 'lucide-vue-next'
import {
  formatArtifactValue,
  formatArtifactRollValue,
  maxLevel,
  type ArtifactRow,
} from '../../data/artifacts'
import { inferArtifactRolls } from '../../data/artifact-rolls'
import { statName } from '../../data/game'
import { locale, t } from '../../i18n'
import { SLOTS } from '../../domain/types'
import { setDetail } from '../../data/details'
import { Dialog, DialogContent, DialogTitle } from '../ui/dialog'
import ArtifactInventoryCard from './ArtifactInventoryCard.vue'
import GameText from '../characters/GameText.vue'

const props = defineProps<{
  row: ArtifactRow | null
  rank?: { position: number; of: number }
  index: number
  total: number
}>()
const emit = defineEmits<{ close: []; step: [delta: number] }>()
const detail = ref<SetDetail>()
const isDescriptionLoading = ref(false)
const hasDescriptionError = ref(false)
const retry = ref(0)
const description = computed(() => props.row
  ? detail.value?.lore[SLOTS.indexOf(props.row.artifact.slotKey)]
  : undefined,
)
watch(
  [() => props.row?.artifact.setKey, locale, retry],
  async ([key, language], _, onCleanup) => {
    let cancelled = false
    onCleanup(() => { cancelled = true })
    detail.value = undefined
    hasDescriptionError.value = false
    isDescriptionLoading.value = !!key
    if (!key) return
    try {
      const loaded = await setDetail(key, language)
      if (!cancelled) detail.value = loaded
    } catch {
      if (!cancelled) hasDescriptionError.value = true
    } finally {
      if (!cancelled) isDescriptionLoading.value = false
    }
  },
  { immediate: true },
)
const rolls = computed(() => (props.row ? inferArtifactRolls(props.row.artifact) : []))
const rollCount = computed(() =>
  rolls.value.length && rolls.value.every((line) => line.length)
    ? rolls.value.reduce((sum, line) => sum + line.length, 0)
    : null,
)
const remaining = computed(() =>
  props.row
    ? Math.floor(maxLevel(props.row.artifact.rarity) / 4) - Math.floor(props.row.artifact.level / 4)
    : 0,
)
function onKeydown(event: KeyboardEvent) {
  if (props.total < 2 || props.index < 0 || event.altKey || event.ctrlKey || event.metaKey) return
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault()
    emit('step', event.key === 'ArrowLeft' ? -1 : 1)
  }
}
</script>
<template>
  <Dialog :open="!!row" @update:open="!$event && emit('close')">
    <DialogContent
      class="relic-detail-dialog"
      :aria-describedby="undefined"
      :show-close-button="false"
      overlay-class="relic-detail-overlay"
      @keydown="onKeydown"
    >
      <template v-if="row">
        <header class="relic-detail-header">
          <DialogTitle as="h1">{{ row.name }}</DialogTitle
          ><span v-if="index >= 0" class="muted">{{ index + 1 }} / {{ total }}</span>
          <button
            type="button"
            class="icon-button"
            :disabled="total < 2 || index < 0"
            :aria-label="t('artifactPrevious')"
            @click="emit('step', -1)"
          >
            <ArrowLeft :size="17" />
          </button>
          <button
            type="button"
            class="icon-button"
            :disabled="total < 2 || index < 0"
            :aria-label="t('artifactNext')"
            @click="emit('step', 1)"
          >
            <ArrowRight :size="17" />
          </button>
          <button type="button" class="icon-button" :aria-label="t('close')" @click="emit('close')">
            <X :size="20" />
          </button>
        </header>
        <div class="relic-detail-body">
          <div class="relic-detail-layout">
            <ArtifactInventoryCard :row="row" still>
              <template #description>
                <p v-if="isDescriptionLoading" class="relic-detail-description muted" role="status">{{ t('artifactDescriptionLoading') }}</p>
                <div v-else-if="hasDescriptionError" class="relic-detail-description" role="alert">
                  <p>{{ t('artifactDescriptionError') }}</p>
                  <button type="button" class="text-button" @click="retry++">{{ t('retry') }}</button>
                </div>
                <GameText v-else-if="description" class="relic-detail-description armory-lore muted" :text="description" />
              </template>
            </ArtifactInventoryCard>
            <div class="relic-detail-numbers">
              <dl class="relic-detail-metrics">
                <div :title="t('artifactCvHint')">
                  <dt>CV</dt>
                  <dd>{{ row.cv.toFixed(1) }}</dd>
                </div>
                <div :title="t('artifactRvHint')">
                  <dt>RV</dt>
                  <dd>{{ row.rv }}%</dd>
                </div>
                <div :title="t('artifactRollHint')">
                  <dt>{{ t('artifactRolls') }}</dt>
                  <dd>
                    {{ rollCount === null ? t('missing') : rollCount
                    }}<small v-if="remaining"> +{{ remaining }}</small>
                  </dd>
                </div>
                <div v-if="rank" :title="t('artifactRankHint')">
                  <dt>{{ t('artifactRank') }}</dt>
                  <dd>
                    #{{ rank.position }}<small> / {{ rank.of }}</small>
                  </dd>
                </div>
              </dl>
              <ul class="relic-roll-details" :aria-label="t('artifactSubstats')">
                <li v-for="(stat, index) in row.artifact.substats" :key="stat.key">
                  <div>
                    <strong>{{ statName(stat.key) }}</strong
                    ><span class="roll-bars" aria-hidden="true"
                      ><i
                        v-for="(roll, n) in rolls[index]"
                        :key="n"
                        :data-quality="roll.quality" /></span
                    ><b>{{ formatArtifactValue(stat.key, stat.value) }}</b>
                  </div>
                  <p v-if="rolls[index]?.length">
                    <span
                      v-for="(roll, n) in rolls[index]"
                      :key="n"
                      :data-quality="roll.quality"
                      :title="t('artifactRollTier', { tier: 60 + roll.quality * 10 })"
                      >{{ formatArtifactRollValue(stat.key, roll.value) }}</span
                    >
                  </p>
                  <p v-else class="muted">{{ t('missing') }}</p>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </template>
    </DialogContent>
  </Dialog>
</template>
