<script setup lang="ts">
import UiSelect from '../components/ui/UiSelect.vue'
import { computed, ref } from 'vue'
import { History, Upload, Download, Trash2, Check, ArrowRightLeft } from 'lucide-vue-next'
import { useWorkspace } from '../stores/workspace'
import { downloadJson } from '../domain/import'
import type { Snapshot } from '../domain/types'
const store = useWorkspace()
defineEmits<{ import: [] }>()
const compareId = ref(''),
  pending = ref<Snapshot>(),
  deletion = ref<HTMLDialogElement>(),
  error = ref('')
const groups = computed(() => {
  const byUid = new Map<string, Snapshot[]>()
  for (const snapshot of store.data.snapshots) {
    const group = byUid.get(snapshot.uid)
    if (group) group.push(snapshot)
    else byUid.set(snapshot.uid, [snapshot])
  }
  return [...byUid].map(([uid, snapshots]) => ({ uid, snapshots }))
})
const comparableSnapshots = computed(() =>
  store.data.snapshots.filter((s) => s.id !== store.data.activeId && s.uid === store.active?.uid),
)
const compare = computed(() => comparableSnapshots.value.find((s) => s.id === compareId.value))
const activatingId = ref('')
const actionError = ref('')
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
  error.value = ''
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
  actionError.value = ''
  try {
    await store.persist()
  } catch (e) {
    actionError.value = String(e)
  }
}
async function activate(s: Snapshot) {
  activatingId.value = s.id
  actionError.value = ''
  try {
    await store.activate(s.id)
  } catch (e) {
    actionError.value = String(e)
  } finally {
    activatingId.value = ''
  }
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
  <p v-if="actionError" class="error-message" role="alert">{{ actionError }}</p>
  <section v-if="comparableSnapshots.length" class="panel comparison">
    <div class="section-heading">
      <h2><ArrowRightLeft :size="18" />快照数量对比</h2>
      <label for="comparison"
        >将当前快照与<UiSelect
          id="comparison"
          v-model="compareId"
          :options="[
            { value: '', label: '选择另一份快照' },
            ...comparableSnapshots.map((s) => ({ value: s.id, label: s.name })),
          ]"
      /></label>
    </div>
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
  <section v-for="group in groups" :key="group.uid" class="snapshot-group">
    <h2>{{ group.uid ? `UID ${group.uid}` : '未提供 UID' }}</h2>
    <div class="snapshot-rows">
      <article
        v-for="s in group.snapshots"
        :key="s.id"
        class="snapshot-row"
        :class="{ 'is-current': s.id === store.data.activeId }"
      >
        <div class="snapshot-identity">
          <label :for="`name-${s.id}`" class="visually-hidden">快照名称</label
          ><input
            :id="`name-${s.id}`"
            class="snapshot-row-name"
            :value="s.name"
            maxlength="120"
            @change="rename(s, $event)"
          />
          <span class="snapshot-source">{{ s.source }}</span>
        </div>
        <div class="snapshot-row-times">
          <span>导入 {{ date(s.importedAt) }}</span>
          <span>采集 {{ date(s.capturedAt) }}</span>
        </div>
        <div class="snapshot-row-counts">
          <span
            >角色 <b>{{ s.inventory.characters.length }}</b></span
          ><span
            >武器 <b>{{ s.inventory.weapons.length }}</b></span
          ><span
            >圣遗物 <b>{{ s.inventory.artifacts.length }}</b></span
          >
        </div>
        <div class="snapshot-row-actions">
          <span v-if="s.id === store.data.activeId" class="pill success"
            ><Check :size="13" />当前快照</span
          ><button
            v-else
            type="button"
            class="secondary"
            :disabled="!!activatingId"
            @click="activate(s)"
          >
            {{ activatingId === s.id ? '正在保存' : '设为当前' }}</button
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
        <details v-if="s.warnings.length" class="snapshot-row-warnings">
          <summary class="warning-text">{{ s.warnings.length }} 条导入提示</summary>
          <p v-for="w in s.warnings" :key="w" class="muted">{{ w }}</p>
        </details>
      </article>
    </div>
  </section>
  <dialog ref="deletion" class="confirm-dialog" aria-labelledby="delete-title">
    <h2 id="delete-title">删除这份快照？</h2>
    <p>将从本机删除 "{{ pending?.name }}"。已收藏的配装保留独立副本，不受影响。</p>
    <p v-if="error" class="error-message" role="alert">{{ error }}</p>
    <div class="dialog-bottom">
      <button type="button" class="secondary" @click="deletion?.close()">取消</button
      ><button type="button" class="danger-button" @click="remove">确认删除</button>
    </div>
  </dialog>
</template>

<style scoped>
.snapshot-group {
  margin-bottom: 20px;
}
.snapshot-group > h2 {
  margin: 0 0 8px;
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--secondary);
}
.snapshot-rows {
  border: 1px solid var(--line);
  border-radius: 9px;
  overflow: hidden;
  background: var(--surface);
}
.snapshot-row {
  display: grid;
  grid-template-columns: minmax(180px, 1fr) minmax(190px, auto) auto auto;
  align-items: center;
  gap: 12px 24px;
  padding: 12px 16px;
}
.snapshot-row + .snapshot-row {
  border-top: 1px solid var(--line);
}
.snapshot-row.is-current {
  background: var(--accent-soft);
}
.snapshot-identity {
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.snapshot-row-name {
  width: 100%;
  min-height: 28px;
  padding: 0 4px;
  margin-left: -4px;
  background: transparent;
  border: 1px solid transparent;
  font-size: 0.88rem;
  font-weight: 600;
  text-overflow: ellipsis;
}
.snapshot-row-name:hover {
  border-color: var(--line);
}
.snapshot-source,
.snapshot-row-times {
  color: var(--muted);
  font-size: 0.73rem;
}
.snapshot-source {
  overflow-wrap: anywhere;
}
.snapshot-row-times {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.snapshot-row-counts,
.snapshot-row-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  white-space: nowrap;
}
.snapshot-row-counts {
  font-size: 0.75rem;
  color: var(--secondary);
}
.snapshot-row-counts b {
  margin-left: 4px;
  font-variant-numeric: tabular-nums;
  color: var(--ink);
}
.snapshot-row-actions {
  justify-content: flex-end;
  gap: 6px;
}
.snapshot-row-actions .secondary {
  min-height: 30px;
  padding: 4px 10px;
  font-size: 0.75rem;
}
.snapshot-row-warnings {
  grid-column: 1 / -1;
  font-size: 0.75rem;
}
@media (max-width: 1200px) {
  .snapshot-row {
    grid-template-columns: minmax(180px, 1fr) auto;
    gap: 8px 16px;
  }
  .snapshot-row-times {
    grid-column: 1;
    grid-row: 2;
  }
  .snapshot-row-counts {
    grid-column: 1;
    grid-row: 3;
  }
  .snapshot-row-actions {
    grid-column: 2;
    grid-row: 1 / 4;
  }
}
@media (max-width: 560px) {
  .snapshot-row {
    grid-template-columns: minmax(0, 1fr);
    padding: 10px 12px;
  }
  .snapshot-row-actions {
    grid-column: 1;
    grid-row: 4;
    flex-wrap: wrap;
  }
}
</style>
