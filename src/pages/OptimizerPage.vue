<script setup lang="ts">
import { computed, onBeforeUnmount, ref, toRaw, watch } from 'vue'
import { Play, Square, RotateCcw, Plus, Minus } from 'lucide-vue-next'
import {
  NumberFieldRoot,
  NumberFieldInput,
  NumberFieldIncrement,
  NumberFieldDecrement,
} from 'reka-ui'
import { useWorkspace } from '../stores/workspace'
import {
  defaultConfig,
  METRICS,
  SLOTS,
  type Metric,
  type SearchConfig,
  type SearchReport,
  type Snapshot,
  type Inventory,
} from '../domain/types'
import { filterPool, validateConfig, validateConfigStep } from '../domain/solver'
import { buildEquipmentKey, type BuildPreview } from '../domain/build-preview'
import { toast } from 'vue-sonner'
import { characterInfo, weaponInfo, gameName, slotNames, metricNames } from '../data/game'
import { randomUUID } from '../utils/randomUUID'
import OptimizerConfig from '../components/optimizer/OptimizerConfig.vue'
import OptimizerResults from '../components/optimizer/OptimizerResults.vue'
import OptimizerQuickEquipment from '../components/optimizer/OptimizerQuickEquipment.vue'
import UiEmpty from '../components/ui/UiEmpty.vue'
import UiSelect from '../components/ui/UiSelect.vue'

const store = useWorkspace()
defineEmits<{ import: [] }>()
const view = ref<'config' | 'results'>('config')
const configEditor = ref<InstanceType<typeof OptimizerConfig>>()
const quickEquipment = ref<InstanceType<typeof OptimizerQuickEquipment>>()
const config = computed(() => store.data.config)
const countDraft = ref<number | undefined>(config.value.count)
const countError = ref('')
const countField = ref<HTMLElement>()
function updateCount(value: number | undefined) {
  countDraft.value = value
  countError.value = ''
  if (value !== undefined) config.value.count = value
}
watch(
  () => config.value.count,
  (value) => {
    countDraft.value = value
    countError.value = ''
  },
)
const report = ref<SearchReport | null>(null)
const reportConfig = ref<SearchConfig>()
const reportSnapshot = ref<Snapshot>()
const previewWeaponId = ref('')
const displaySort = ref<Metric | 'expectation'>('expectation')
const displayDirection = ref<'asc' | 'desc'>('desc')
const showWeapon = ref(false)
const showCharacter = ref(false)
const savingBuildKeys = ref(new Set<string>())
const savedBuildKeys = computed(() => new Set(store.data.saved.map(
  (build) => buildEquipmentKey(build.snapshotId, build.config, build.result.ids),
)))
const emptyInventory: Inventory = { characters: [], weapons: [], artifacts: [] }
const previewConfig = computed(() => ({
  ...(reportConfig.value ?? defaultConfig()),
  weaponId: previewWeaponId.value,
}))
watch(reportConfig, (value) => {
  previewWeaponId.value = value?.weaponId ?? ''
  displaySort.value = value?.sortBy ?? 'expectation'
  displayDirection.value = value?.direction ?? 'desc'
})
const running = ref(false)
const error = ref('')
const previewError = ref('')
const stale = ref(false)
const cancelled = ref(false)
let worker: Worker | undefined
let persistTimer: ReturnType<typeof setTimeout> | undefined

function persist() {
  // store.persist 已显示持久化错误，避免定时回调产生未处理异常。
  store.persist().catch(() => {})
}
function stop() {
  worker?.terminate()
  worker = undefined
  if (running.value) {
    running.value = false
    cancelled.value = true
    if (report.value) report.value.complete = false
  }
}
watch(
  config,
  () => {
    stale.value = !!reportConfig.value
    if (running.value) stop()
    clearTimeout(persistTimer)
    persistTimer = setTimeout(persist, 500)
  },
  { deep: true },
)
watch(
  () => config.value.characterKey,
  () => {
    const inventory = store.active?.inventory
    const current = inventory?.weapons.find((w) => w.id === config.value.weaponId)
    if (
      current &&
      weaponInfo(current.key)?.type !== characterInfo(config.value.characterKey)?.weapon
    ) {
      config.value.weaponId =
        inventory?.weapons.find((w) => w.location === config.value.characterKey)?.id ?? ''
    }
  },
)
watch(
  () => store.data.activeId,
  () => {
    stop()
    report.value = null
    reportConfig.value = undefined
    reportSnapshot.value = undefined
    stale.value = false
    cancelled.value = false
    error.value = ''
    view.value = 'config'
    countDraft.value = config.value.count
    countError.value = ''
  },
)
onBeforeUnmount(() => {
  stop()
  clearTimeout(persistTimer)
  persist()
})
function reset() {
  stop()
  store.data.config = defaultConfig()
  store.data.config.characterKey = store.active?.inventory.characters[0]?.key ?? ''
  // 保留报告及其独立条件，以便返回查看上次结果。
  stale.value = !!reportConfig.value
  error.value = ''
  countDraft.value = config.value.count
  countError.value = ''
}
type SearchMessage =
  { type: 'error'; message: string } | { type: 'progress' | 'done'; report: SearchReport }
function run() {
  error.value = ''
  try {
    const snapshot = store.active
    if (!snapshot) throw new Error('请先导入背包数据。')
    try {
      if (countDraft.value === undefined) throw new Error('请输入目标方案数量（1～100）。')
      validateConfigStep(snapshot.inventory, config.value, 4)
    } catch (cause) {
      countError.value = cause instanceof Error ? cause.message : String(cause)
      countField.value?.querySelector('input')?.focus()
      return
    }
    validateConfig(snapshot.inventory, config.value)
    const pools = filterPool(snapshot.inventory, config.value)
    const empty = SLOTS.filter((_, index) => !pools[index]!.length)
    if (empty.length)
      throw new Error(
        `${empty.map((slot) => slotNames[slot]).join('、')}没有可选圣遗物，请放宽筛选或主词条要求。`,
      )
    stop()
    reportConfig.value = JSON.parse(JSON.stringify(config.value)) as SearchConfig
    reportSnapshot.value = JSON.parse(JSON.stringify(snapshot)) as Snapshot
    report.value = null
    cancelled.value = false
    stale.value = false
    view.value = 'results'
    running.value = true
    countError.value = ''
    const currentWorker = new Worker(new URL('../workers/optimizer.ts', import.meta.url), {
      type: 'module',
    })
    worker = currentWorker
    currentWorker.onmessage = (event: MessageEvent<SearchMessage>) => {
      if (worker !== currentWorker) return
      if (event.data.type === 'error') {
        error.value = event.data.message
        if (report.value) report.value.complete = false
      } else {
        report.value = event.data.report
        if (event.data.type === 'progress') return
      }
      running.value = false
      currentWorker.terminate()
      worker = undefined
    }
    currentWorker.onerror = () => {
      if (worker !== currentWorker) return
      error.value = '计算线程运行失败，请重试。'
      if (report.value) report.value.complete = false
      running.value = false
      currentWorker.terminate()
      worker = undefined
    }
    currentWorker.postMessage({
      inventory: toRaw(reportSnapshot.value.inventory),
      config: toRaw(reportConfig.value),
    })
  } catch (cause) {
    worker?.terminate()
    worker = undefined
    running.value = false
    error.value = cause instanceof Error ? cause.message : String(cause)
  }
}
async function save(build: BuildPreview) {
  const character = reportSnapshot.value?.inventory.characters.find(
    (c) => c.key === reportConfig.value?.characterKey,
  )
  if (!character || !reportSnapshot.value) return
  const key = buildEquipmentKey(reportSnapshot.value.id, build.config, build.result.ids)
  if (savedBuildKeys.value.has(key) || savingBuildKeys.value.has(key)) return
  savingBuildKeys.value.add(key)
  try {
    await store.saveBuild(
      JSON.parse(
        JSON.stringify({
          id: randomUUID(),
          name: `${gameName('characters', character.key)} · 方案 ${build.rank}`,
          snapshotId: reportSnapshot.value.id,
          savedAt: Date.now(),
          config: build.config,
          result: build.result,
          artifacts: build.artifacts,
          character,
          weapon: build.weapon,
        }),
      ),
    )
    toast.success('方案已收藏到本地。')
  } catch (cause) {
    toast.error(`收藏失败：${cause instanceof Error ? cause.message : String(cause)}`)
  } finally {
    savingBuildKeys.value.delete(key)
  }
}
</script>
<template>
  <section v-if="!store.active" class="panel">
    <UiEmpty title="暂无快照"
      ><button type="button" class="primary" @click="$emit('import')">导入数据</button></UiEmpty
    >
  </section>
  <div v-else class="optimizer-workspace">
    <header class="optimizer-toolbar panel">
      <nav class="optimizer-view-tabs" aria-label="配装视图">
        <button type="button" :aria-pressed="view === 'config'" @click="view = 'config'">
          配置条件</button
        ><button type="button" :aria-pressed="view === 'results'" @click="view = 'results'">
          计算结果
        </button>
      </nav>
      <OptimizerQuickEquipment
        :key="view"
        ref="quickEquipment"
        :inventory="
          view === 'config' ? store.active.inventory : (reportSnapshot?.inventory ?? emptyInventory)
        "
        :config="view === 'config' ? config : previewConfig"
        :preview="view === 'results'"
        :disabled="view === 'results' && (running || !report)"
        :search-weapon-id="reportConfig?.weaponId"
        @preview-weapon="previewWeaponId = $event"
      />
      <div v-show="view === 'results'" class="optimizer-result-toolbar">
        <div class="optimizer-toolbar-group optimizer-result-sort" role="group" aria-label="结果排序">
          <label for="display-sort">排序<UiSelect
            id="display-sort"
            v-model="displaySort"
            :options="[
              { value: 'expectation', label: '攻击 × 双暴期望' },
              ...METRICS.map((key) => ({ value: key, label: metricNames[key] })),
            ]"
          /></label>
          <label for="display-direction">方向<UiSelect
            id="display-direction"
            v-model="displayDirection"
            :options="[
              { value: 'desc', label: '从高到低' },
              { value: 'asc', label: '从低到高' },
            ]"
          /></label>
        </div>
        <div class="optimizer-toolbar-group optimizer-result-sources" role="group" aria-label="面板来源明细">
          <label class="checkbox-line"><input v-model="showWeapon" type="checkbox" /><span>武器数值</span></label>
          <label class="checkbox-line"><input v-model="showCharacter" type="checkbox" /><span>人物基础属性</span></label>
        </div>
      </div>
      <div class="optimizer-toolbar-group optimizer-toolbar-actions" role="group" aria-label="搜索操作">
        <div ref="countField" class="optimizer-count-field">
          <label for="optimizer-count">目标方案数量</label>
          <NumberFieldRoot
            id="optimizer-count"
            :model-value="countDraft"
            :min="1"
            :max="100"
            :step="1"
            :format-options="{ maximumFractionDigits: 0 }"
            :disabled="running"
            disable-wheel-change
            class="optimizer-number-field"
            @update:model-value="updateCount"
          >
            <NumberFieldDecrement class="optimizer-number-step" aria-label="减少目标方案数量"
              ><Minus :size="14"
            /></NumberFieldDecrement>
            <NumberFieldInput
              class="optimizer-count-input"
              aria-label="目标方案数量"
              :aria-invalid="!!countError || undefined"
            />
            <NumberFieldIncrement class="optimizer-number-step" aria-label="增加目标方案数量"
              ><Plus :size="14"
            /></NumberFieldIncrement>
          </NumberFieldRoot>
        </div>
        <button
          v-if="view === 'config'"
          type="button"
          class="secondary optimizer-reset"
          :disabled="running"
          @click="configEditor?.reset()"
        >
          <RotateCcw :size="14" />重置
        </button>
        <button v-if="running" type="button" class="secondary optimizer-stop" @click="stop">
          <Square :size="14" />停止搜索
        </button>
        <button
          v-else
          type="submit"
          form="optimizer-config-form"
          class="primary"
          @click="view = 'config'"
        >
          <Play :size="15" />{{ reportConfig ? '重新计算' : '开始计算' }}
        </button>
      </div>
      <div class="optimizer-toolbar-status" aria-live="polite">
        <p v-if="countError" class="error-message" role="alert">{{ countError }}</p>
        <p v-if="error || (view === 'results' && previewError)" class="error-message" role="alert">
          {{ error || previewError }}
        </p>
        <p v-if="cancelled && stale && view === 'config'" class="banner warning">
          条件已修改，搜索已停止。结果视图保留上次已找到的方案。
        </p>
        <template v-if="view === 'results'">
          <p v-if="stale" class="banner warning">条件已更改，当前仍为上次计算的方案，请重新计算。</p>
          <p v-if="cancelled || (report && !report.complete && !running && !error)" class="banner warning">
            {{ cancelled ? '搜索已停止' : '搜索未完成' }}。当前方案不能保证全局最优。
          </p>
        </template>
      </div>
    </header>
    <OptimizerConfig
      ref="configEditor"
      v-show="view === 'config'"
      :config="config"
      :inventory="store.active.inventory"
      :running="running"
      @run="run"
      @reset="reset"
      @select-equipment="quickEquipment?.openSelection($event)"
    />
    <OptimizerResults
      v-model:preview-weapon-id="previewWeaponId"
      :display-sort="displaySort"
      :direction="displayDirection"
      :show-weapon="showWeapon"
      :show-character="showCharacter"
      :saved-build-keys="savedBuildKeys"
      :saving-build-keys="savingBuildKeys"
      v-show="view === 'results'"
      :snapshot="reportSnapshot"
      :config="reportConfig"
      :report="report"
      :running="running"
      :error="error"
      @preview-error="previewError = $event"
      @save="save"
    />
  </div>
</template>
