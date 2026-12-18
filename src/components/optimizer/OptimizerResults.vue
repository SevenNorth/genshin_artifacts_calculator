<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ProgressRoot, ProgressIndicator, TooltipProvider } from 'reka-ui'
import {
  type Metric,
  type SearchConfig,
  type SearchReport,
  type Snapshot,
} from '../../domain/types'
import { compareBuilds, rate } from '../../domain/solver'
import { buildEquipmentKey, type BuildView } from '../../domain/build-view'
import OptimizerResultRow from './OptimizerResultRow.vue'

const props = defineProps<{
  snapshot?: Snapshot
  config?: SearchConfig
  report: SearchReport | null
  running: boolean
  error: string
  displaySort: Metric | 'expectation'
  direction: 'asc' | 'desc'
  savedBuildKeys: ReadonlySet<string>
  savingBuildKeys: ReadonlySet<string>
}>()
const emit = defineEmits<{ save: [build: BuildView]; resultError: [message: string] }>()
const page = ref(1)
const pageSize = 10
const searchProgress = computed(() => {
  const report = props.report
  if (!report || !report.combinations) return null
  const percent = report.coveredCombinations / report.combinations * 100
  return Math.max(0, Math.min(report.complete ? 100 : 99.9, percent))
})
const character = computed(() =>
  props.snapshot?.inventory.characters.find((c) => c.key === props.config?.characterKey),
)
const results = ref<HTMLElement>()
watch(
  () => props.config,
  () => {
    page.value = 1
  },
)
watch([() => props.displaySort, () => props.direction], () => {
  page.value = 1
})
watch(
  [page, () => props.displaySort, () => props.direction],
  () => {
    if (results.value) results.value.scrollTop = 0
  },
  { flush: 'post' },
)
const ordered = computed(() => {
  if (!props.config || !props.report) return []
  const config = { ...props.config, sortBy: props.displaySort, direction: props.direction }
  return props.report.results
    .map((result) => ({ source: result, sorted: { ...result, ...rate(result.stats, config) } }))
    .toSorted((a, b) => compareBuilds(a.sorted, b.sorted, config))
    .map((row) => row.source)
})
const pages = computed(() => Math.max(1, Math.ceil(ordered.value.length / pageSize)))
watch(pages, (count) => {
  page.value = Math.min(page.value, count)
})
const resultBuilds = computed((): { builds: BuildView[]; error: string } => {
  if (!character.value || !props.config || !props.snapshot) return { builds: [], error: '' }
  try {
    const config = props.config
    const weapon = props.snapshot.inventory.weapons.find((weapon) => weapon.id === config.weaponId) ?? null
    const artifactsById = new Map(props.snapshot.inventory.artifacts.map((a) => [a.id, a]))
    const builds = ordered.value
      .slice((page.value - 1) * pageSize, page.value * pageSize)
      .map((result, index) => {
        const artifacts = result.ids.map((id) => {
          const artifact = artifactsById.get(id)
          if (!artifact) throw new Error('方案中的圣遗物不在本次计算快照内，请重新计算。')
          return artifact
        })
        return {
          result,
          artifacts,
          config,
          weapon,
          rank: (page.value - 1) * pageSize + index + 1,
        }
      })
    return { builds, error: '' }
  } catch (cause) {
    return { builds: [], error: cause instanceof Error ? cause.message : String(cause) }
  }
})
watch(() => resultBuilds.value.error, (message) => emit('resultError', message), { immediate: true })
</script>
<template>
  <section class="optimizer-result-view">
    <TooltipProvider :delay-duration="200">
    <div v-if="running" class="optimizer-search-loading">
      <ProgressRoot
        :model-value="searchProgress"
        aria-label="配装搜索进度"
        :aria-valuetext="searchProgress === null ? '正在准备搜索' : `已覆盖 ${Math.floor(searchProgress)}% 的候选组合`"
        class="optimizer-search-progress"
      >
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <circle class="optimizer-search-track" cx="24" cy="24" r="20" />
          <ProgressIndicator as-child>
            <circle
              class="optimizer-search-indicator"
              cx="24" cy="24" r="20" pathLength="100"
              :style="{ strokeDasharray: `${searchProgress === null ? 70 : Math.max(1, searchProgress)} 100` }"
            />
          </ProgressIndicator>
        </svg>
        <span v-if="searchProgress !== null" class="optimizer-search-percent" aria-hidden="true">{{ Math.floor(searchProgress) }}%</span>
      </ProgressRoot>
      <span role="status">{{ searchProgress === null ? '正在准备搜索' : '正在搜索全部候选' }}</span>
    </div>
    <div v-show="!running" ref="results" class="optimizer-result-list">
      <OptimizerResultRow
        v-for="build in resultBuilds.builds"
        :key="build.result.ids.join(',')"
        :build="build"
        :character="character!"
        :is-saving="savingBuildKeys.has(buildEquipmentKey(snapshot!.id, build.config, build.result.ids))"
        :is-saved="savedBuildKeys.has(buildEquipmentKey(snapshot!.id, build.config, build.result.ids)) && !savingBuildKeys.has(buildEquipmentKey(snapshot!.id, build.config, build.result.ids))"
        @save="$emit('save', $event)"
      />
      <div
        v-if="!running && !resultBuilds.builds.length && !error && !resultBuilds.error"
        class="panel empty-state"
      >
        <p>
          {{
            report
              ? '没有找到符合条件的组合，请检查套装、各部位数量与属性目标。'
              : '设置条件后开始计算。'
          }}
        </p>
      </div>
    </div>
    <footer v-show="!running" class="optimizer-result-pagination">
      <span>共 {{ ordered.length }} 套</span
      ><button type="button" class="secondary" :disabled="page === 1" @click="page--">上一页</button
      ><span>{{ page }} / {{ pages }}</span
      ><button type="button" class="secondary" :disabled="page === pages" @click="page++">
        下一页
      </button>
    </footer>
    </TooltipProvider>
  </section>
</template>
