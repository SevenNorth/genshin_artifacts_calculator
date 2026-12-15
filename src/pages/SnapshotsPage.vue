<script setup lang="ts">
import UiSelect from '../components/ui/UiSelect.vue'
import { computed, ref } from 'vue'
import {
  History,
  Upload,
  Download,
  Trash2,
  Database,
  Check,
  ArrowRightLeft,
  HardDrive,
} from 'lucide-vue-next'
import { useWorkspace } from '../stores/workspace'
import { downloadJson } from '../domain/import'
import type { Snapshot } from '../domain/types'
const store = useWorkspace()
defineEmits<{ import: [] }>()
const compareId = ref(''),
  pending = ref<Snapshot>(),
  deletion = ref<HTMLDialogElement>(),
  error = ref('')
const compare = computed(() => store.data.snapshots.find((s) => s.id === compareId.value))
const rows = computed(() => {
  const a = store.active?.inventory,
    b = compare.value?.inventory
  return [
    { title: '角色', a: a?.characters.length ?? 0, b: b?.characters.length ?? 0 },
    { title: '武器', a: a?.weapons.length ?? 0, b: b?.weapons.length ?? 0 },
    { title: '圣遗物', a: a?.artifacts.length ?? 0, b: b?.artifacts.length ?? 0 },
    {
      title: '五星圣遗物',
      a: a?.artifacts.filter((x) => x.rarity === 5).length ?? 0,
      b: b?.artifacts.filter((x) => x.rarity === 5).length ?? 0,
    },
    {
      title: '满级圣遗物',
      a: a?.artifacts.filter((x) => x.level === [0, 4, 4, 12, 16, 20][x.rarity]).length ?? 0,
      b: b?.artifacts.filter((x) => x.level === [0, 4, 4, 12, 16, 20][x.rarity]).length ?? 0,
    },
  ]
})
function backup() {
  downloadJson(
    { app: 'genshin_artifacts_calculator', ...store.data },
    `gi-gear-backup-${new Date().toISOString().slice(0, 10)}.json`,
  )
}
function askDelete(s: Snapshot) {
  pending.value = s
  deletion.value?.showModal()
}
async function remove() {
  if (!pending.value) return
  try {
    await store.removeSnapshot(pending.value.id)
    pending.value = undefined
    deletion.value?.close()
  } catch (e) {
    error.value = String(e)
  }
}
async function rename(s: Snapshot, event: Event) {
  s.name = (event.target as HTMLInputElement).value.trim().slice(0, 120) || '未命名快照'
  await store.persist().catch(() => {})
}
const date = (time: number | null) => (time ? new Date(time).toLocaleString('zh-CN') : '文件未提供')
</script>
<template>
  <div class="page-toolbar">
    <button
      type="button"
      class="secondary"
      :disabled="!store.data.snapshots.length"
      @click="backup"
    >
      <Download :size="16" />完整备份</button
    ><button type="button" class="primary" @click="$emit('import')">
      <Upload :size="16" />导入快照
    </button>
  </div>
  <div class="local-note storage-explainer">
    <HardDrive :size="21" />
    <p>
      数据保存在当前浏览器的
      IndexedDB（<code>genshin-artifacts-calculator</code>）中。不同浏览器、端口或设备的存储相互独立。完整备份包含原始快照、配装条件和收藏方案；可通过导入恢复。清理网站数据前请先备份。
    </p>
  </div>
  <section v-if="store.data.snapshots.length > 1" class="panel comparison">
    <div class="section-heading">
      <h2><ArrowRightLeft :size="18" />快照数量对比</h2>
      <label for="comparison"
        >将当前快照与<UiSelect
          id="comparison"
          v-model="compareId"
          :options="[
            { value: '', label: '选择另一份快照' },
            ...store.data.snapshots
              .filter((s) => s.id !== store.data.activeId)
              .map((s) => ({ value: s.id, label: s.name })),
          ]"
      /></label>
    </div>
    <p
      v-if="compare && store.active?.uid && compare.uid && store.active.uid !== compare.uid"
      class="banner warning"
    >
      这两份快照的 UID 不同，以下仅为数量对比。
    </p>
    <div v-if="compare && compare.id !== store.data.activeId" class="comparison-grid">
      <div v-for="r in rows" :key="r.title">
        <span>{{ r.title }}</span><strong>{{ r.b }} <ArrowRightLeft :size="14" /> {{ r.a }}</strong
        ><small :class="r.a >= r.b ? 'positive' : 'negative'"
          >{{ r.a >= r.b ? '+' : '' }}{{ r.a - r.b }}</small
        >
      </div>
    </div>
    <p v-else class="muted">选择一份快照，查看它与当前快照的数量差异。</p>
  </section>
  <section v-if="!store.data.snapshots.length" class="panel empty-state">
    <History :size="40" />
    <h2>还没有快照</h2>
    <p>导入第一份 JSON，开始保存你的背包记录。</p>
    <button type="button" class="primary" @click="$emit('import')">导入数据</button>
  </section>
  <div class="snapshot-list">
    <article
      v-for="s in store.data.snapshots"
      :key="s.id"
      class="panel snapshot-card"
      :class="{ 'snapshot-active': s.id === store.data.activeId }"
    >
      <div class="snapshot-icon"><Database :size="24" /></div>
      <div class="snapshot-main">
        <label :for="`name-${s.id}`" class="visually-hidden">快照名称</label
        ><input
          :id="`name-${s.id}`"
          class="snapshot-name"
          :value="s.name"
          maxlength="120"
          @change="rename(s, $event)"
        />
        <p>
          {{ s.source }}<span v-if="s.uid"> · UID {{ s.uid }}</span>
        </p>
        <div class="snapshot-times">
          <span>导入 {{ date(s.importedAt) }}</span
          ><span>采集 {{ date(s.capturedAt) }}</span>
        </div>
        <div class="snapshot-counts">
          <span
            >角色 <b>{{ s.inventory.characters.length }}</b></span
          ><span
            >武器 <b>{{ s.inventory.weapons.length }}</b></span
          ><span
            >圣遗物 <b>{{ s.inventory.artifacts.length }}</b></span
          >
        </div>
        <details v-if="s.warnings.length">
          <summary class="warning-text">{{ s.warnings.length }} 条导入提示</summary>
          <p v-for="w in s.warnings" :key="w" class="muted">{{ w }}</p>
        </details>
      </div>
      <div class="snapshot-actions">
        <span v-if="s.id === store.data.activeId" class="pill success"
          ><Check :size="13" />当前快照</span
        ><button
          v-else
          type="button"
          class="secondary"
          @click="store.activate(s.id).catch(() => {})"
        >
          切换使用</button
        ><button
          type="button"
          class="icon-button"
          :aria-label="`导出快照 ${s.name}`"
          @click="downloadJson(s.raw, `${s.name}.json`)"
        >
          <Download :size="18" /></button
        ><button
          type="button"
          class="icon-button danger"
          :aria-label="`删除快照 ${s.name}`"
          @click="askDelete(s)"
        >
          <Trash2 :size="17" />
        </button>
      </div>
    </article>
  </div>
  <dialog ref="deletion" class="confirm-dialog" aria-labelledby="delete-title">
    <h2 id="delete-title">删除这份快照？</h2>
    <p>将从本机删除“{{ pending?.name }}”。已收藏的配装保留独立副本，不受影响。</p>
    <p v-if="error" class="error-message" role="alert">{{ error }}</p>
    <div class="dialog-bottom">
      <button type="button" class="secondary" @click="deletion?.close()">取消</button
      ><button type="button" class="danger-button" @click="remove">确认删除</button>
    </div>
  </dialog>
</template>
