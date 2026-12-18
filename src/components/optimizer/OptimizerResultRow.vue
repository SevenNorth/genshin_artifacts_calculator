<script setup lang="ts">
import { computed, ref } from 'vue'
import { Bookmark, Check, Download } from 'lucide-vue-next'
import {
  TooltipRoot, TooltipTrigger, TooltipPortal, TooltipContent,
  HoverCardRoot, HoverCardTrigger, HoverCardPortal, HoverCardContent,
} from 'reka-ui'
import type { BuildView } from '../../domain/build-view'
import type { Character, Metric } from '../../domain/types'
import { downloadJson } from '../../domain/import'
import { formatMetric, gameName, metricNames } from '../../data/game'
import ArtifactCard from '../ArtifactCard.vue'
import OptimizerSetEffect from './OptimizerSetEffect.vue'

const props = defineProps<{
  build: BuildView
  character: Character
  isSaved: boolean
  isSaving: boolean
  hideSave?: boolean
  showArtifactDetails?: boolean
}>()
const hoveredArtifactId = ref('')
function setArtifactOpen(id: string, open: boolean) {
  if (open) hoveredArtifactId.value = id
  else if (hoveredArtifactId.value === id) hoveredArtifactId.value = ''
}
defineEmits<{ save: [build: BuildView] }>()
const metrics = computed(() => [
  ...new Set<Metric>([
    'hp',
    'atk',
    'def',
    'critRate',
    'critDmg',
    'em',
    'er',
    ...props.build.config.targets.map((t) => t.key),
  ]),
])
const metricRows = computed(() => metrics.value.map((metric) => {
  const gap = props.build.result.gaps.find((gap) => gap.key === metric)
  const isTarget = props.build.config.targets.some((target) => target.key === metric && (target.min !== null || target.max !== null))
  return {
    metric,
    gap,
    isTarget,
    description: gap
      ? `${metricNames[metric]}${gap.side === 'min' ? '还差' : '超出上限'} ${formatMetric(metric, Math.abs(gap.delta))}`
      : '',
  }
}))
const sets = computed(() => {
  const counts = new Map<string, number>()
  props.build.artifacts.forEach((a) => counts.set(a.setKey, (counts.get(a.setKey) ?? 0) + 1))
  return [...counts]
    .sort((a, b) => b[1] - a[1])
    .map(([key, count]) => `${gameName('sets', key)} ${count}`)
    .join(' / ')
})
function exportGood() {
  downloadJson(
    {
      format: 'GOOD',
      version: 3,
      source: 'genshin_artifacts_calculator',
      characters: [props.character],
      weapons: props.build.weapon ? [{ ...props.build.weapon, location: props.character.key }] : [],
      artifacts: props.build.artifacts.map((a) => ({ ...a, location: props.character.key })),
    },
    `${props.character.key}-build-${props.build.rank}.json`,
  )
}
</script>
<template>
  <article class="optimizer-result-row" :data-result-ids="build.result.ids.join(',')">
    <div class="optimizer-build-overview panel">
      <div class="optimizer-build-heading">
        <strong>方案 {{ build.rank }}</strong
        ><span class="pill" :class="build.result.distance === 0 ? 'success' : 'warning-pill'"
          >{{ build.result.distance === 0 ? '全部达标' : '接近目标' }}</span
        >
      </div>
      <p class="optimizer-build-sets">{{ sets }}</p>
      <dl class="optimizer-build-stats">
        <TooltipRoot v-for="row in metricRows" :key="row.metric" :disabled="!row.gap">
          <TooltipTrigger as-child>
            <div class="optimizer-build-stat-row" :class="{ 'is-target': row.isTarget, 'is-unmet': !!row.gap }" :tabindex="row.gap ? 0 : undefined">
              <dt>{{ metricNames[row.metric] }}</dt>
              <dd :data-metric="row.metric">{{ formatMetric(row.metric, build.result.stats[row.metric]) }}</dd>
            </div>
          </TooltipTrigger>
          <TooltipPortal v-if="row.gap">
            <TooltipContent class="optimizer-gap-tooltip" :side-offset="6">{{ row.description }}</TooltipContent>
          </TooltipPortal>
        </TooltipRoot>
      </dl>
      <div class="optimizer-build-actions">
        <button v-if="!hideSave" type="button" class="text-button optimizer-save" :class="{ 'is-saved': isSaved }" :disabled="isSaved || isSaving" @click="$emit('save', build)">
          <Check v-if="isSaved" :size="14" /><Bookmark v-else :size="14" />{{ isSaving ? '收藏中' : isSaved ? '已收藏' : '收藏' }}</button
        ><button type="button" class="text-button" @click="exportGood">
          <Download :size="14" />导出方案
        </button>
      </div>
    </div>
    <slot name="weapon" />
    <div class="optimizer-result-artifacts">
      <HoverCardRoot
        v-for="artifact in build.artifacts"
        :key="artifact.id"
        :open="!!showArtifactDetails && hoveredArtifactId === artifact.id"
        :open-delay="120"
        :close-delay="150"
        :enable-touch="showArtifactDetails"
        @update:open="setArtifactOpen(artifact.id, $event)"
      >
        <HoverCardTrigger as-child>
          <ArtifactCard :artifact="artifact" compact :tabindex="showArtifactDetails ? 0 : undefined" @keydown.esc="hoveredArtifactId = ''" />
        </HoverCardTrigger>
        <HoverCardPortal v-if="showArtifactDetails">
          <HoverCardContent class="optimizer-set-effects" side="right" :side-offset="8" :collision-padding="10" role="tooltip" :aria-label="`${gameName('sets', artifact.setKey)}套装效果与描述`">
            <OptimizerSetEffect :set-key="artifact.setKey" :slot="artifact.slotKey" />
          </HoverCardContent>
        </HoverCardPortal>
      </HoverCardRoot>
    </div>
  </article>
</template>
