<script setup lang="ts">
import { computed } from 'vue'
import { Bookmark, Check, Download } from 'lucide-vue-next'
import { TooltipRoot, TooltipTrigger, TooltipPortal, TooltipContent } from 'reka-ui'
import { characterStats, weaponStats, displayStat, type StatValues } from '@gdt/game-data/stats'
import type { BuildPreview } from '../../domain/build-preview'
import type { Character, Metric } from '../../domain/types'
import { downloadJson } from '../../domain/import'
import { formatMetric, formatSub, gameName, metricNames, statName } from '../../data/game'
import ArtifactCard from '../ArtifactCard.vue'

const props = defineProps<{
  build: BuildPreview
  character: Character
  showWeapon: boolean
  showCharacter: boolean
  isPreview: boolean
  isSaved: boolean
  isSaving: boolean
}>()
defineEmits<{ save: [build: BuildPreview] }>()
const metrics = computed(() => [
  ...new Set<Metric>([
    ...props.build.config.targets.map((t) => t.key),
    'atk',
    'critRate',
    'critDmg',
    'er',
    'hp',
    'def',
    'em',
  ]),
])
const metricRows = computed(() => metrics.value.map((metric) => {
  const gap = props.build.result.gaps.find((gap) => gap.key === metric)
  return {
    metric,
    gap,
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
const baseNames: Record<string, string> = {
  baseHp: '基础生命',
  baseAtk: '基础攻击',
  baseDef: '基础防御',
}
function sourceRows(values: StatValues) {
  return Object.entries(values)
    .filter(([, value]) => value !== 0)
    .map(([key, value]) => ({
      key,
      label: baseNames[key] ?? statName(key),
      value: formatSub(key, displayStat(key, value)),
    }))
}
const characterSource = computed(() => sourceRows(characterStats(props.character)))
const weaponSource = computed(() =>
  props.build.weapon ? sourceRows(weaponStats(props.build.weapon)) : [],
)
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
          >{{ isPreview ? '预览' : ''
          }}{{ build.result.distance === 0 ? '全部达标' : '接近目标' }}</span
        >
      </div>
      <p class="optimizer-build-sets">{{ sets }}</p>
      <dl class="optimizer-build-stats">
        <TooltipRoot v-for="row in metricRows" :key="row.metric" :disabled="!row.gap">
          <TooltipTrigger as-child>
            <div class="optimizer-build-stat-row" :class="{ 'is-unmet': !!row.gap }" :tabindex="row.gap ? 0 : undefined">
              <dt>{{ metricNames[row.metric] }}</dt>
              <dd :data-metric="row.metric">{{ formatMetric(row.metric, build.result.stats[row.metric]) }}</dd>
            </div>
          </TooltipTrigger>
          <TooltipPortal v-if="row.gap">
            <TooltipContent class="optimizer-gap-tooltip" :side-offset="6">{{ row.description }}</TooltipContent>
          </TooltipPortal>
        </TooltipRoot>
      </dl>
      <section v-if="showWeapon" class="optimizer-stat-source">
        <strong>武器数值</strong>
        <p>
          {{
            build.weapon
              ? `${gameName('weapons', build.weapon.key)} · Lv.${build.weapon.level} · 精${build.weapon.refinement}`
              : '不装备武器'
          }}
        </p>
        <dl>
          <template v-for="row in weaponSource" :key="row.key"
            ><dt>{{ row.label }}</dt>
            <dd>{{ row.value }}</dd></template
          >
        </dl>
      </section>
      <section v-if="showCharacter" class="optimizer-stat-source">
        <strong>人物基础属性</strong>
        <p>
          {{ gameName('characters', character.key) }} · Lv.{{ character.level }} · 突破
          {{ character.ascension }}
        </p>
        <dl>
          <template v-for="row in characterSource" :key="row.key"
            ><dt>{{ row.label }}</dt>
            <dd>{{ row.value }}</dd></template
          >
        </dl>
      </section>
      <div class="optimizer-build-actions">
        <button type="button" class="text-button optimizer-save" :class="{ 'is-saved': isSaved }" :disabled="isSaved || isSaving" @click="$emit('save', build)">
          <Check v-if="isSaved" :size="14" /><Bookmark v-else :size="14" />{{ isSaving ? '收藏中' : isSaved ? '已收藏' : '收藏' }}</button
        ><button type="button" class="text-button" @click="exportGood">
          <Download :size="14" />导出方案
        </button>
      </div>
    </div>
    <div class="optimizer-result-artifacts">
      <ArtifactCard
        v-for="artifact in build.artifacts"
        :key="artifact.id"
        :artifact="artifact"
        compact
      />
    </div>
  </article>
</template>
