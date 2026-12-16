<script setup lang="ts">
import { computed, onBeforeUnmount, ref, toRaw, watch } from 'vue'
import { useWorkspace } from '../stores/workspace'
import {
  defaultConfig,
  SLOTS,
  type SearchConfig,
  type SearchReport,
  type Snapshot,
} from '../domain/types'
import { filterPool, validateConfig } from '../domain/solver'
import type { BuildPreview } from '../domain/build-preview'
import { characterInfo, weaponInfo, gameName, slotNames } from '../data/game'
import { randomUUID } from '../utils/randomUUID'
import OptimizerConfig from '../components/optimizer/OptimizerConfig.vue'
import OptimizerResults from '../components/optimizer/OptimizerResults.vue'
import UiEmpty from '../components/ui/UiEmpty.vue'

const store = useWorkspace()
defineEmits<{ import: [] }>()
const view = ref<'config' | 'results'>('config')
const config = computed(() => store.data.config)
const report = ref<SearchReport | null>(null)
const reportConfig = ref<SearchConfig>()
const reportSnapshot = ref<Snapshot>()
const running = ref(false)
const error = ref('')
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
}
type SearchMessage =
  | { type: 'error'; message: string }
  | { type: 'progress' | 'done'; report: SearchReport }
function run() {
  error.value = ''
  try {
    const snapshot = store.active
    if (!snapshot) throw new Error('请先导入背包数据。')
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
  } catch (cause) {
    error.value = `收藏失败：${String(cause)}`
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
    <nav class="optimizer-view-tabs" aria-label="配装视图">
      <button type="button" :aria-pressed="view === 'config'" @click="view = 'config'">
        配置条件</button
      ><button type="button" :aria-pressed="view === 'results'" @click="view = 'results'">
        计算结果<span v-if="report"> {{ report.results.length }}</span
        ><span v-if="running"> · 搜索中</span></button
      ><button v-if="running" type="button" class="secondary" @click="stop">停止搜索</button>
    </nav>
    <p v-if="error && view === 'config'" class="error-message" role="alert">{{ error }}</p>
    <p v-if="cancelled && stale && view === 'config'" class="banner warning">
      条件已修改，搜索已停止。结果视图保留上次已找到的方案。
    </p>
    <OptimizerConfig
      v-show="view === 'config'"
      :config="config"
      :inventory="store.active.inventory"
      :snapshot-name="store.active.name"
      :running="running"
      @run="run"
      @reset="reset"
    />
    <OptimizerResults
      v-show="view === 'results'"
      :snapshot="reportSnapshot"
      :config="reportConfig"
      :report="report"
      :running="running"
      :stale="stale"
      :cancelled="cancelled"
      :error="error"
      @edit="view = 'config'"
      @stop="stop"
      @save="save"
    />
  </div>
</template>
