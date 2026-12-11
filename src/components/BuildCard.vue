<script setup lang="ts">
import { computed, ref } from 'vue'
import { Bookmark, ChevronDown, Download, Check, TriangleAlert } from 'lucide-vue-next'
import type { Artifact, BuildResult, Character, SearchConfig, Weapon } from '../domain/types'
import { formatMetric, metricNames, gameName } from '../data/game'
import { downloadJson } from '../domain/import'
import ArtifactCard from './ArtifactCard.vue'
import GameIcon from './GameIcon.vue'
const props = defineProps<{
  result: BuildResult
  artifacts: Artifact[]
  character: Character
  weapon: Weapon | null
  config: SearchConfig
  rank: number
  saved?: boolean
}>()
defineEmits<{ save: [] }>()
const expanded = ref(false)
const sets = computed(() => {
  const counts = new Map<string, number>()
  props.artifacts.forEach((a) => counts.set(a.setKey, (counts.get(a.setKey) ?? 0) + 1))
  return [...counts]
    .sort((a, b) => b[1] - a[1])
    .map(([set, n]) => `${gameName('sets', set)} ${n}`)
    .join(' / ')
})
const rows = computed(() =>
  [
    ...new Set([
      ...props.config.targets.map((t) => t.key),
      'atk',
      'critRate',
      'critDmg',
      'er',
    ] as const),
  ].slice(0, 8),
)
function exportGood() {
  downloadJson(
    {
      format: 'GOOD',
      version: 3,
      source: 'genshin_artifacts_calculator',
      characters: [props.character],
      weapons: props.weapon ? [{ ...props.weapon, location: props.character.key }] : [],
      artifacts: props.artifacts.map((a) => ({ ...a, location: props.character.key })),
    },
    `${props.character.key}-build-${props.rank}.json`,
  )
}
</script>
<template>
  <article class="build-card panel" :class="{ 'near-build': result.distance > 0 }">
    <div class="build-top">
      <span class="build-rank">{{ String(rank).padStart(2, '0') }}</span>
      <div class="build-title">
        <strong>{{ sets }}</strong
        ><span class="muted"
          >{{ gameName('characters', character.key) }} ·
          {{ weapon ? gameName('weapons', weapon.key) : '未装备武器' }}</span
        >
      </div>
      <span class="pill" :class="result.distance === 0 ? 'success' : 'warning-pill'"
        ><Check v-if="result.distance === 0" :size="12" /><TriangleAlert v-else :size="12" />{{
          result.distance === 0 ? '全部达标' : '接近目标'
        }}</span
      >
    </div>
    <div class="build-metrics">
      <div
        v-for="m in rows"
        :key="m"
        :class="{ 'unmet-metric': result.gaps.some((g) => g.key === m) }"
      >
        <span>{{ metricNames[m] }}</span
        ><strong>{{ formatMetric(m, result.stats[m]) }}</strong>
      </div>
    </div>
    <div class="build-pieces">
      <div v-for="a in artifacts" :key="a.id">
        <GameIcon kind="artifact" :item-key="a.setKey" :slot="a.slotKey" :rarity="a.rarity" /><span
          >+{{ a.level }}</span
        ><small>{{
          a.location
            ? a.location === character.key
              ? '原装备'
              : `来自${gameName('characters', a.location)}`
            : '未装备'
        }}</small>
      </div>
    </div>
    <div v-if="result.gaps.length" class="build-gaps">
      <span v-for="gap in result.gaps" :key="gap.key"
        >{{ metricNames[gap.key] }}{{ gap.side === 'min' ? '还差' : '超出上限' }}
        {{ formatMetric(gap.key, Math.abs(gap.delta)) }}</span
      >
    </div>
    <div class="build-actions">
      <button
        type="button"
        class="text-button"
        :aria-expanded="expanded"
        @click="expanded = !expanded"
      >
        {{ expanded ? '收起详情' : '查看五件详情'
        }}<ChevronDown :size="14" :class="{ rotated: expanded }" />
      </button>
      <div>
        <button v-if="!saved" type="button" class="text-button" @click="$emit('save')">
          <Bookmark :size="15" />收藏</button
        ><button type="button" class="text-button" @click="exportGood">
          <Download :size="15" />导出方案
        </button>
      </div>
    </div>
    <div v-if="expanded" class="build-detail">
      <p class="muted">
        导出的是这套方案的 GOOD 文件，不会改动游戏中的实际装备。备选方案之间可以共享圣遗物。
      </p>
      <div class="build-artifact-grid">
        <ArtifactCard v-for="a in artifacts" :key="a.id" :artifact="a" compact />
      </div>
    </div>
  </article>
</template>
