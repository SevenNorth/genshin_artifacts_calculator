<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { hasWeaponStats } from '@gdt/game-data/stats'
import {
  METRICS,
  type Metric,
  type SearchConfig,
  type SearchReport,
  type Snapshot,
} from '../../domain/types'
import { compareBuilds, rate } from '../../domain/solver'
import { previewBuild, type BuildPreview } from '../../domain/build-preview'
import {
  characterInfo,
  weaponInfo,
  gameName,
  metricNames,
  slotNames,
  statName,
} from '../../data/game'
import UiSelect from '../ui/UiSelect.vue'
import OptimizerResultRow from './OptimizerResultRow.vue'

const props = defineProps<{
  snapshot?: Snapshot
  config?: SearchConfig
  report: SearchReport | null
  running: boolean
  stale: boolean
  cancelled: boolean
  error: string
}>()
defineEmits<{ edit: []; stop: []; save: [build: BuildPreview] }>()
const displaySort = ref<Metric | 'expectation'>(props.config?.sortBy ?? 'expectation')
const direction = ref<'asc' | 'desc'>(props.config?.direction ?? 'desc')
const previewWeaponId = ref(props.config?.weaponId ?? '')
const showWeapon = ref(false)
const showCharacter = ref(false)
const page = ref(1)
const pageSize = 10
const character = computed(() =>
  props.snapshot?.inventory.characters.find((c) => c.key === props.config?.characterKey),
)
const weapons = computed(
  () =>
    props.snapshot?.inventory.weapons.filter(
      (w) =>
        hasWeaponStats(w.key) &&
        weaponInfo(w.key)?.type === characterInfo(character.value?.key ?? '')?.weapon,
    ) ?? [],
)
const searchWeapon = computed(
  () => props.snapshot?.inventory.weapons.find((w) => w.id === props.config?.weaponId) ?? null,
)
const previewWeapon = computed(
  () => weapons.value.find((w) => w.id === previewWeaponId.value) ?? null,
)
const isPreview = computed(() => !!props.config && previewWeaponId.value !== props.config.weaponId)
const results = ref<HTMLElement>()
const previewConfig = computed(() =>
  props.config ? { ...props.config, weaponId: previewWeaponId.value } : undefined,
)
watch(
  () => props.config,
  () => {
    displaySort.value = props.config?.sortBy ?? 'expectation'
    direction.value = props.config?.direction ?? 'desc'
    previewWeaponId.value = props.config?.weaponId ?? ''
    page.value = 1
  },
)
watch([displaySort, direction], () => {
  page.value = 1
})
watch(
  [page, displaySort, direction],
  () => {
    if (results.value) results.value.scrollTop = 0
  },
  { flush: 'post' },
)
const ordered = computed(() => {
  if (!props.config || !props.report) return []
  const config = { ...props.config, sortBy: displaySort.value, direction: direction.value }
  return props.report.results
    .map((result) => ({ source: result, sorted: { ...result, ...rate(result.stats, config) } }))
    .toSorted((a, b) => compareBuilds(a.sorted, b.sorted, config))
    .map((row) => row.source)
})
const pages = computed(() => Math.max(1, Math.ceil(ordered.value.length / pageSize)))
watch(pages, (count) => {
  page.value = Math.min(page.value, count)
})
const previews = computed((): { builds: BuildPreview[]; error: string } => {
  if (!character.value || !previewConfig.value || !props.snapshot) return { builds: [], error: '' }
  try {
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
          result: isPreview.value
            ? previewBuild(
                result,
                character.value!,
                previewWeapon.value,
                artifacts,
                previewConfig.value!,
              )
            : result,
          artifacts,
          config: previewConfig.value!,
          weapon: previewWeapon.value,
          rank: (page.value - 1) * pageSize + index + 1,
        }
      })
    return { builds, error: '' }
  } catch (cause) {
    return { builds: [], error: cause instanceof Error ? cause.message : String(cause) }
  }
})
const summaries = computed(() => {
  const c = props.config
  if (!c) return []
  return [
    `套装：${c.setMode === 'any' ? '不限' : [c.setA, ...(c.setMode === 'twoTwo' ? [c.setB] : [])].map((key) => gameName('sets', key)).join(' + ')}`,
    ...(['sands', 'goblet', 'circlet'] as const).map(
      (slot) => `${slotNames[slot]}：${c.mains[slot].map(statName).join(' / ') || '不限'}`,
    ),
    ...c.targets.map((t) => `${metricNames[t.key]}：${t.min ?? '不限'} 至 ${t.max ?? '不限'}`),
    `星级：${c.rarities.join(' / ')}；等级：${c.minLevel} 至 ${c.maxLevel}；装备状态：${{ all: '全部', free: '仅未装备', current: '未装备 + 当前角色装备', equipped: '仅已装备' }[c.equipped]}`,
    `搜索：${c.count} 套 / ${c.seconds} 秒；${c.sortBy === 'expectation' ? '攻击 × 双暴期望' : metricNames[c.sortBy]}${c.direction === 'desc' ? '越高越好' : '越低越好'}；${c.includeNear ? '允许接近目标补齐' : '仅达标方案'}`,
  ]
})
</script>
<template>
  <section class="optimizer-result-view">
    <header class="optimizer-result-context">
      <div>
        <strong>{{ character ? gameName('characters', character.key) : '暂无计算结果' }}</strong
        ><span v-if="snapshot">{{ snapshot.name }}</span
        ><span v-if="report"
          >{{ report.results.length }} 套 / {{ (report.elapsed / 1000).toFixed(1) }} 秒 / 访问
          {{ report.nodes.toLocaleString('zh-CN') }} 个节点</span
        >
      </div>
      <span v-if="running" class="pill processing">搜索中</span
      ><span v-else-if="report?.complete && !error" class="pill success">搜索完成</span
      ><button v-if="running" type="button" class="secondary" @click="$emit('stop')">
        停止搜索</button
      ><button type="button" class="secondary" @click="$emit('edit')">修改条件</button>
    </header>
    <p class="field-note">
      计算常驻面板，不计队伍增益、共鸣和条件触发效果。攻击 × 双暴期望是排序指标，不等于技能伤害。
    </p>
    <details v-if="config" class="optimizer-report-conditions">
      <summary>本次计算条件</summary>
      <p>
        搜索武器：{{
          searchWeapon
            ? `${gameName('weapons', searchWeapon.key)} · Lv.${searchWeapon.level} · 精${searchWeapon.refinement}`
            : '不装备武器'
        }}
      </p>
      <p v-for="summary in summaries" :key="summary">{{ summary }}</p>
    </details>
    <div class="optimizer-result-toolbar">
      <label for="display-sort"
        >排序<UiSelect
          id="display-sort"
          v-model="displaySort"
          :options="[
            { value: 'expectation', label: '攻击 × 双暴期望' },
            ...METRICS.map((key) => ({ value: key, label: metricNames[key] })),
          ]"
      /></label>
      <label for="display-direction"
        >方向<UiSelect
          id="display-direction"
          v-model="direction"
          :options="[
            { value: 'desc', label: '从高到低' },
            { value: 'asc', label: '从低到高' },
          ]"
      /></label>
      <label for="preview-weapon"
        >预览武器<UiSelect
          id="preview-weapon"
          v-model="previewWeaponId"
          :disabled="running || !config"
          :options="[
            { value: '', label: '不装备武器' },
            ...weapons.map((w) => ({
              value: w.id,
              label: `${gameName('weapons', w.key)} · Lv.${w.level} · 精${w.refinement}`,
            })),
          ]"
      /></label>
      <button
        v-if="isPreview && config"
        type="button"
        class="text-button"
        :disabled="running"
        @click="previewWeaponId = config.weaponId"
      >
        恢复搜索武器
      </button>
      <label class="checkbox-line"><input v-model="showWeapon" type="checkbox" />武器数值</label
      ><label class="checkbox-line"
        ><input v-model="showCharacter" type="checkbox" />人物基础属性</label
      >
    </div>
    <p class="field-note">
      达标优先，未达标按缺口排序，仅重排已保留方案。排序依据原搜索武器的面板；两个勾选项只控制来源明细显示。
    </p>
    <p v-if="isPreview" class="banner warning">
      搜索武器：{{ searchWeapon ? gameName('weapons', searchWeapon.key) : '不装备武器' }} ->
      预览武器：{{
        previewWeapon ? gameName('weapons', previewWeapon.key) : '不装备武器'
      }}。仅更新面板与达标情况，保留原有顺序，不保证是新武器下的最优组合。收藏与导出使用预览武器。
    </p>
    <p v-if="stale" class="banner warning">条件已更改，当前仍为上次计算的方案，请重新计算。</p>
    <p
      v-if="cancelled || (report && !report.complete && !running && !error)"
      class="banner warning"
    >
      {{ cancelled ? '搜索已停止' : '已达到搜索时限' }}。当前搜索未完成，不能保证全局最优。
    </p>
    <p v-if="error || previews.error" class="error-message" role="alert">
      {{ error || previews.error }}
    </p>
    <div v-if="running" class="search-progress">
      <progress aria-label="配装搜索进行中"></progress><span>正在搜索全部候选</span>
    </div>
    <div ref="results" class="optimizer-result-list">
      <OptimizerResultRow
        v-for="build in previews.builds"
        :key="build.result.ids.join(',')"
        :build="build"
        :character="character!"
        :show-weapon="showWeapon"
        :show-character="showCharacter"
        :is-preview="isPreview"
        @save="$emit('save', $event)"
      />
      <div
        v-if="!running && !previews.builds.length && !error && !previews.error"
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
    <footer class="optimizer-result-pagination">
      <span>共 {{ ordered.length }} 套</span
      ><button type="button" class="secondary" :disabled="page === 1" @click="page--">上一页</button
      ><span>{{ page }} / {{ pages }}</span
      ><button type="button" class="secondary" :disabled="page === pages" @click="page++">
        下一页
      </button>
    </footer>
  </section>
</template>
