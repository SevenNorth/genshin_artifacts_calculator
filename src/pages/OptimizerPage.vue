<script setup lang="ts">
import UiSelect from '../components/ui/UiSelect.vue'
import { computed, onBeforeUnmount, ref, toRaw, watch } from 'vue'
import {
  Sparkles,
  Plus,
  X,
  Play,
  Square,
  ListFilter,
  ArrowDownWideNarrow,
  Target,
  Info,
  Upload,
  Check,
  Timer,
  RotateCcw,
} from 'lucide-vue-next'
import { useWorkspace } from '../stores/workspace'
import { randomUUID } from '../utils/randomUUID'
import { filterPool, compareBuilds, rate, validateConfig } from '../domain/solver'
import {
  METRICS,
  defaultConfig,
  SLOTS,
  type BuildResult,
  type Inventory,
  type Metric,
  type SearchConfig,
  type SearchReport,
  type Snapshot,
} from '../domain/types'
import {
  gameName,
  characterInfo,
  weaponInfo,
  metricNames,
  mainOptions,
  statName,
  slotNames,
} from '../data/game'
import { hasCharacterStats, hasWeaponStats } from '@gdt/game-data/stats'
import GameIcon from '../components/GameIcon.vue'
import BuildCard from '../components/BuildCard.vue'
import UiEmpty from '../components/ui/UiEmpty.vue'
const store = useWorkspace()
defineEmits<{ import: [] }>()
const config = computed(() => store.data.config)
const inv = computed(() => store.active?.inventory)
const character = computed(() =>
  inv.value?.characters.find((c) => c.key === config.value.characterKey),
)
const weapon = computed(
  () => inv.value?.weapons.find((w) => w.id === config.value.weaponId) ?? null,
)
const weapons = computed(
  () =>
    inv.value?.weapons.filter(
      (w) =>
        hasWeaponStats(w.key) &&
        characterInfo(config.value.characterKey)?.weapon === weaponInfo(w.key)?.type,
    ) ?? [],
)
const sets = computed(() =>
  [...new Set(inv.value?.artifacts.map((a) => a.setKey) ?? [])].sort((a, b) =>
    gameName('sets', a).localeCompare(gameName('sets', b), 'zh-CN'),
  ),
)
const pools = computed(() =>
  inv.value ? filterPool(inv.value, config.value) : SLOTS.map(() => []),
)
const candidateCount = computed(() => pools.value.reduce((n, p) => n + p.length, 0))
const report = ref<SearchReport | null>(null),
  running = ref(false),
  error = ref(''),
  stale = ref(false),
  cancelled = ref(false)
const reportConfig = ref<SearchConfig>(),
  reportSnapshot = ref<Snapshot>()
const displaySort = ref<Metric | 'expectation'>('expectation'),
  displayDirection = ref<'asc' | 'desc'>('desc')
let worker: Worker | undefined, persistTimer: ReturnType<typeof setTimeout> | undefined
watch(
  config,
  () => {
    stale.value = !!report.value
    clearTimeout(persistTimer)
    persistTimer = setTimeout(() => store.persist().catch(() => {}), 500)
    if (running.value) stop()
  },
  { deep: true },
)
watch(
  () => config.value.characterKey,
  () => {
    if (weapon.value && !weapons.value.some((w) => w.id === weapon.value!.id))
      config.value.weaponId =
        inv.value?.weapons.find((w) => w.location === config.value.characterKey)?.id ?? ''
  },
)
watch(
  () => store.data.activeId,
  () => {
    stop()
    report.value = null
    stale.value = false
  },
)
onBeforeUnmount(() => {
  worker?.terminate()
  clearTimeout(persistTimer)
  store.persist().catch(() => {})
})
function stop() {
  worker?.terminate()
  worker = undefined
  if (running.value) {
    running.value = false
    cancelled.value = true
    if (report.value) report.value.complete = false
  }
}
function reset() {
  stop()
  store.data.config = defaultConfig()
  store.data.config.characterKey = inv.value?.characters[0]?.key ?? ''
  report.value = null
}
function num(event: Event): number | null {
  const value = (event.target as HTMLInputElement).value
  return value === '' ? null : Number(value)
}
function addTarget() {
  const key = METRICS.find((k) => !config.value.targets.some((t) => t.key === k))
  if (key) config.value.targets.push({ key, min: null, max: null })
}
function run() {
  error.value = ''
  stop()
  cancelled.value = false
  try {
    if (!inv.value || !store.active) throw new Error('请先导入背包数据。')
    validateConfig(inv.value, config.value)
    const empty = SLOTS.filter((_, i) => !pools.value[i]!.length)
    if (empty.length)
      throw new Error(
        `${empty.map((s) => slotNames[s]).join('、')}没有可选圣遗物，请放宽筛选或主词条要求。`,
      )
    reportConfig.value = JSON.parse(JSON.stringify(config.value)) as SearchConfig
    reportSnapshot.value = JSON.parse(JSON.stringify(store.active)) as Snapshot
    displaySort.value = config.value.sortBy
    displayDirection.value = config.value.direction
    report.value = null
    stale.value = false
    running.value = true
    worker = new Worker(new URL('../workers/optimizer.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (event) => {
      if (event.data.type === 'error') {
        error.value = event.data.message
        running.value = false
        worker?.terminate()
        return
      }
      report.value = event.data.report
      if (event.data.type === 'done') {
        running.value = false
        worker?.terminate()
        worker = undefined
      }
    }
    worker.onerror = () => {
      error.value = '计算线程启动失败，请刷新后重试。'
      running.value = false
      worker?.terminate()
    }
    worker.postMessage({
      inventory: toRaw(reportSnapshot.value.inventory),
      config: toRaw(reportConfig.value),
    })
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
    running.value = false
  }
}
const displayed = computed(() => {
  if (!report.value || !reportConfig.value) return []
  const c = { ...reportConfig.value, sortBy: displaySort.value, direction: displayDirection.value }
  return report.value.results
    .map((r) => ({ ...r, ...rate(r.stats, c) }))
    .toSorted((a, b) => compareBuilds(a, b, c))
})
function pieces(result: BuildResult) {
  return result.ids.map((id) => reportSnapshot.value!.inventory.artifacts.find((a) => a.id === id)!)
}
const resultCharacter = computed(() =>
  reportSnapshot.value?.inventory.characters.find(
    (c) => c.key === reportConfig.value?.characterKey,
  ),
)
const resultWeapon = computed(
  () =>
    reportSnapshot.value?.inventory.weapons.find((w) => w.id === reportConfig.value?.weaponId) ??
    null,
)
async function save(result: BuildResult, rank: number) {
  if (!reportSnapshot.value || !reportConfig.value || !resultCharacter.value) return
  try {
    await store.saveBuild(
      JSON.parse(
        JSON.stringify({
          id: randomUUID(),
          name: `${gameName('characters', resultCharacter.value.key)} · 方案 ${rank}`,
          snapshotId: reportSnapshot.value.id,
          savedAt: Date.now(),
          config: reportConfig.value,
          result,
          artifacts: pieces(result),
          character: resultCharacter.value,
          weapon: resultWeapon.value,
        }),
      ),
    )
  } catch (e) {
    error.value = `收藏失败：${String(e)}`
  }
}
</script>
<template>
  <section v-if="!store.active" class="panel">
    <UiEmpty title="暂无快照"
      ><button type="button" class="primary" @click="$emit('import')">
        <Upload :size="16" />导入
      </button></UiEmpty
    >
  </section>
  <div v-else class="optimizer-layout">
    <form class="optimizer-form" aria-labelledby="config-title" @submit.prevent="run">
      <div class="form-top">
        <h2 id="config-title"><ListFilter :size="18" />配装条件</h2>
        <button type="button" class="text-button" @click="reset">
          <RotateCcw :size="13" />重置
        </button>
      </div>
      <fieldset class="config-section">
        <legend><span class="step-number">01</span>角色与武器</legend>
        <div v-if="character" class="selected-character">
          <GameIcon
            kind="character"
            :item-key="character.key"
            :rarity="characterInfo(character.key)?.rarity"
          />
          <div>
            <strong>{{ gameName('characters', character.key) }}</strong>
            <p>
              Lv.{{ character.level }} · {{ character.constellation }} 命 · 突破
              {{ character.ascension }}
            </p>
          </div>
        </div>
        <label for="character">选择角色</label
        ><UiSelect
          id="character"
          v-model="config.characterKey"
          required
          :options="[
            { value: '', label: '请选择角色', disabled: true },
            ...(inv?.characters ?? []).map((c) => ({
              value: c.key,
              label:
                gameName('characters', c.key) +
                ' · Lv.' +
                c.level +
                (hasCharacterStats(c.key) ? '' : '（暂缺数值）'),
              disabled: !hasCharacterStats(c.key),
            })),
          ]"
        />
        <label for="weapon">选择武器</label
        ><UiSelect
          id="weapon"
          v-model="config.weaponId"
          :options="[
            { value: '', label: '不装备武器' },
            ...weapons.map((w) => ({
              value: w.id,
              label:
                gameName('weapons', w.key) +
                ' · Lv.' +
                w.level +
                ' · 精' +
                w.refinement +
                (w.location ? ` · ${gameName('characters', w.location)}` : ''),
            })),
          ]"
        />
      </fieldset>
      <fieldset class="config-section">
        <legend><span class="step-number">02</span>套装与主词条</legend>
        <div class="segmented">
          <label
            v-for="item in [
              ['any', '不限套装'],
              ['four', '四件套'],
              ['twoTwo', '2 + 2'],
            ] as const"
            :key="item[0]"
            :class="{ selected: config.setMode === item[0] }"
            ><input v-model="config.setMode" type="radio" name="setMode" :value="item[0]" />{{
              item[1]
            }}</label
          >
        </div>
        <template v-if="config.setMode !== 'any'"
          ><label for="set-a">{{
            config.setMode === 'four' ? '目标四件套' : '第一套（两件）'
          }}</label
          ><UiSelect
            id="set-a"
            v-model="config.setA"
            required
            :options="[
              { value: '', label: '选择套装' },
              ...sets.map((s) => ({ value: s, label: gameName('sets', s) })),
            ]"
        /></template>
        <template v-if="config.setMode === 'twoTwo'"
          ><label for="set-b">第二套（两件）</label
          ><UiSelect
            id="set-b"
            v-model="config.setB"
            required
            :options="[
              { value: '', label: '选择套装' },
              ...sets.map((s) => ({
                value: s,
                label: gameName('sets', s),
                disabled: s === config.setA,
              })),
            ]"
        /></template>
        <p class="field-note">散件位置自由组合。以下主词条可多选，未选择表示不限。</p>
        <fieldset
          v-for="slot in ['sands', 'goblet', 'circlet'] as const"
          :key="slot"
          class="main-stat-group"
        >
          <legend>
            {{ slotNames[slot]
            }}<small>{{
              config.mains[slot].length ? `已选 ${config.mains[slot].length} 项` : '不限'
            }}</small>
          </legend>
          <div class="chips">
            <label
              v-for="key in mainOptions[slot]"
              :key="key"
              :for="`${slot}-${key}`"
              class="chip"
              :class="{ checked: config.mains[slot].includes(key) }"
              ><input
                :id="`${slot}-${key}`"
                v-model="config.mains[slot]"
                type="checkbox"
                :value="key"
              />{{ statName(key) }}</label
            >
          </div>
        </fieldset>
      </fieldset>
      <fieldset class="config-section">
        <legend><span class="step-number">03</span>属性目标</legend>
        <p class="field-note">百分比直接填数值，如充能 180。留空表示不限制。</p>
        <div class="target-header">
          <span>最终面板属性</span><span>下限</span><span>上限</span><span></span>
        </div>
        <div v-for="(t, i) in config.targets" :key="i" class="target-row">
          <label :for="`target-${i}`" class="visually-hidden">第 {{ i + 1 }} 项属性</label
          ><UiSelect
            :id="`target-${i}`"
            v-model="t.key"
            :options="[
              ...METRICS.map((m) => ({
                value: m,
                label: metricNames[m],
                disabled: config.targets.some((x, j) => j !== i && x.key === m),
              })),
            ]"
          /><label :for="`min-${i}`" class="visually-hidden">{{ metricNames[t.key] }}下限</label
          ><input
            :id="`min-${i}`"
            type="number"
            min="0"
            step="any"
            :value="t.min ?? ''"
            placeholder="不限"
            @input="t.min = num($event)"
          /><label :for="`max-${i}`" class="visually-hidden">{{ metricNames[t.key] }}上限</label
          ><input
            :id="`max-${i}`"
            type="number"
            min="0"
            step="any"
            :value="t.max ?? ''"
            placeholder="不限"
            @input="t.max = num($event)"
          /><button
            type="button"
            class="icon-button"
            :aria-label="`删除${metricNames[t.key]}目标`"
            @click="config.targets.splice(i, 1)"
          >
            <X :size="15" />
          </button>
        </div>
        <button
          type="button"
          class="add-target"
          :disabled="config.targets.length >= METRICS.length"
          @click="addTarget"
        >
          <Plus :size="15" />添加属性目标
        </button>
      </fieldset>
      <fieldset class="config-section">
        <legend><span class="step-number">04</span>圣遗物范围</legend>
        <div class="rarity-options">
          <label
            v-for="r in [5, 4, 3, 2, 1]"
            :key="r"
            :for="`rarity-${r}`"
            class="chip"
            :class="{ checked: config.rarities.includes(r) }"
            ><input :id="`rarity-${r}`" v-model="config.rarities" type="checkbox" :value="r" />{{
              r
            }}
            ★</label
          >
        </div>
        <div class="two-fields">
          <div>
            <label for="min-level">最低等级</label
            ><input
              id="min-level"
              v-model.number="config.minLevel"
              type="number"
              min="0"
              max="20"
              required
            />
          </div>
          <div>
            <label for="max-level">最高等级</label
            ><input
              id="max-level"
              v-model.number="config.maxLevel"
              type="number"
              min="0"
              max="20"
              required
            />
          </div>
        </div>
        <label for="equipped">装备状态</label
        ><UiSelect
          id="equipped"
          v-model="config.equipped"
          :options="[
            { value: 'all', label: '全部圣遗物' },
            { value: 'free', label: '仅未装备' },
            { value: 'current', label: '未装备＋当前角色装备' },
            { value: 'equipped', label: '仅已装备' },
          ]"
        />
        <div class="pool-summary">
          <span
            >符合范围 <b>{{ candidateCount }}</b> 件</span
          ><small v-for="(s, i) in SLOTS" :key="s"
            >{{ slotNames[s].slice(0, 1) }} {{ pools[i]?.length ?? 0 }}</small
          >
        </div>
      </fieldset>
      <fieldset class="config-section">
        <legend><span class="step-number">05</span>输出设置</legend>
        <div class="two-fields">
          <div>
            <label for="count">目标方案数</label
            ><input
              id="count"
              v-model.number="config.count"
              type="number"
              min="1"
              max="100"
              required
            />
          </div>
          <div>
            <label for="seconds">最长搜索时间</label
            ><UiSelect
              id="seconds"
              v-model="config.seconds"
              :options="[
                { value: 5, label: '5 秒 · 快速' },
                { value: 20, label: '20 秒 · 标准' },
                { value: 60, label: '60 秒 · 深入' },
                { value: 120, label: '120 秒 · 更深入' },
              ]"
            />
          </div>
        </div>
        <label for="search-sort">达标后优先优化</label>
        <div class="sort-fields">
          <UiSelect
            id="search-sort"
            v-model="config.sortBy"
            :options="[
              { value: 'expectation', label: '攻击 × 双暴期望' },
              ...METRICS.map((m) => ({ value: m, label: metricNames[m] })),
            ]"
          /><label for="search-direction" class="visually-hidden">优化方向</label
          ><UiSelect
            id="search-direction"
            v-model="config.direction"
            :options="[
              { value: 'desc', label: '越高越好' },
              { value: 'asc', label: '越低越好' },
            ]"
          />
        </div>
        <label for="include-near" class="checkbox-line"
          ><input id="include-near" v-model="config.includeNear" type="checkbox" /><span
            >达标方案不足时，用接近目标的方案补齐</span
          ></label
        >
        <p class="field-note">
          接近度按各属性相对缺口之和计算；套装、主词条和范围条件始终严格满足。
        </p>
      </fieldset>
      <div class="run-area">
        <p v-if="error" class="error-message" role="alert">{{ error }}</p>
        <button v-if="!running" type="submit" class="primary run-button">
          <Play :size="17" />开始计算<span>{{ config.count }} 套</span></button
        ><button v-else type="button" class="secondary run-button" @click="stop">
          <Square :size="15" />停止搜索，保留已找到的方案
        </button>
      </div>
    </form>
    <section class="optimizer-results" aria-labelledby="results-title">
      <div class="results-heading">
        <h2 id="results-title">
          配装方案<span v-if="report" class="heading-count">{{ report.results.length }}</span>
        </h2>
        <span v-if="running" class="pill processing"><span class="pulse"></span>搜索中</span
        ><span v-else-if="report?.complete" class="pill success"><Check :size="13" />搜索完成</span>
      </div>
      <div class="calculation-note">
        <Info :size="16" />
        <p>
          计算常驻面板，包含数值库支持的常驻武器与套装加成；不计队伍增益、共鸣和条件触发效果。“攻击
          × 双暴期望”是排序指标，不等于技能伤害。
        </p>
      </div>
      <div v-if="running" class="search-progress">
        <progress aria-label="配装搜索进行中"></progress
        ><span>正在搜索全部候选，不预先裁掉低评分圣遗物…</span>
      </div>
      <div v-if="stale" class="banner warning">
        条件已更改。下方仍为上次计算的方案，请重新计算。
      </div>
      <div v-if="cancelled || (report && !report.complete && !running)" class="banner warning">
        {{
          cancelled ? '搜索已停止' : '已达到搜索时限'
        }}。当前方案是已探索范围内的最好结果，尚未保证全局最优。可增加搜索时间后重新计算。
      </div>
      <template v-if="report"
        ><div class="search-summary">
          <span><Timer :size="14" />{{ (report.elapsed / 1000).toFixed(1) }} 秒</span
          ><span>访问 {{ report.nodes.toLocaleString('zh-CN') }} 个节点</span
          ><span>保留 {{ report.results.filter((r) => r.distance === 0).length }} 套达标方案</span>
        </div>
        <div v-if="report.results.length" class="result-sort">
          <ArrowDownWideNarrow :size="16" /><label for="display-sort">当前方案排序</label
          ><UiSelect
            id="display-sort"
            v-model="displaySort"
            :options="[
              { value: 'expectation', label: '攻击 × 双暴期望' },
              ...METRICS.map((m) => ({ value: m, label: metricNames[m] })),
            ]"
          /><label for="display-direction" class="visually-hidden">结果排序方向</label
          ><UiSelect
            id="display-direction"
            v-model="displayDirection"
            :options="[
              { value: 'desc', label: '从高到低' },
              { value: 'asc', label: '从低到高' },
            ]"
          />
        </div>
        <p v-if="report.results.length" class="field-note">
          达标方案始终优先；未达标按缺口从小到大排列。此处仅重排已保留的方案。
        </p>
        <BuildCard
          v-for="(r, i) in displayed"
          :key="r.ids.join(',')"
          :rank="i + 1"
          :result="r"
          :artifacts="pieces(r)"
          :character="resultCharacter!"
          :weapon="resultWeapon"
          :config="reportConfig!"
          @save="save(r, i + 1)"
        />
        <div v-if="!report.results.length && !running" class="panel empty-state">
          <Target :size="38" />
          <h3>没有找到符合条件的组合</h3>
          <p>检查套装与各部位数量，放宽主词条或属性限制，或开启“接近目标”选项。</p>
        </div>
      </template>
      <section v-else-if="!running" class="panel">
        <UiEmpty title="暂无计算结果" body="设置条件后点击开始计算。" />
      </section>
    </section>
  </div>
</template>
