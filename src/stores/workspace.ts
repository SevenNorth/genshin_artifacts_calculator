import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { defaultConfig, type SavedBuild, type Snapshot, type Workspace } from '../domain/types'
import { loadWorkspace, saveWorkspace } from '../storage/db'
import { parseBackup } from '../domain/backup'

const initial = (): Workspace => ({
  version: 1,
  snapshots: [],
  activeId: '',
  config: defaultConfig(),
  saved: [],
  theme: 'light',
})
export const useWorkspace = defineStore('workspace', () => {
  const data = ref<Workspace>(initial())
  const ready = ref(false)
  const storageError = ref('')
  const status = ref('')
  const active = computed(() => data.value.snapshots.find((s) => s.id === data.value.activeId))
  let queue = Promise.resolve()
  function persist(): Promise<void> {
    const job = queue.catch(() => {}).then(() => saveWorkspace(data.value))
    queue = job
    return job
      .then(() => {
        storageError.value = ''
      })
      .catch((e) => {
        storageError.value = `本地保存失败：${e instanceof Error ? e.message : String(e)}。请立即导出备份，当前内容可能在刷新后丢失。`
        throw e
      })
  }
  async function init() {
    try {
      const stored = await loadWorkspace()
      if (stored?.version === 1) data.value = stored
    } catch (e) {
      storageError.value = `无法读取本地存储：${String(e)}。可以临时使用，请保留原始 JSON。`
    } finally {
      ready.value = true
    }
  }
  function alignSelection() {
    const inventory = active.value?.inventory
    if (!inventory?.characters.some((c) => c.key === data.value.config.characterKey))
      data.value.config.characterKey = inventory?.characters[0]?.key ?? ''
    if (!inventory?.weapons.some((w) => w.id === data.value.config.weaponId))
      data.value.config.weaponId =
        inventory?.weapons.find((w) => w.location === data.value.config.characterKey)?.id ?? ''
  }
  async function addSnapshot(snapshot: Snapshot) {
    data.value.snapshots.unshift(snapshot)
    data.value.activeId = snapshot.id
    alignSelection()
    await persist()
    status.value = `已导入 ${snapshot.name}：${snapshot.inventory.artifacts.length} 件圣遗物。`
  }
  async function activate(id: string) {
    data.value.activeId = id
    alignSelection()
    await persist()
  }
  async function removeSnapshot(id: string) {
    data.value.snapshots = data.value.snapshots.filter((s) => s.id !== id)
    if (data.value.activeId === id) data.value.activeId = data.value.snapshots[0]?.id ?? ''
    alignSelection()
    await persist()
  }
  async function saveBuild(build: SavedBuild) {
    data.value.saved.unshift(build)
    try {
      await persist()
    } catch (cause) {
      data.value.saved = data.value.saved.filter((saved) => saved.id !== build.id)
      throw cause
    }
  }
  async function restore(raw: unknown) {
    const restored = parseBackup(raw)
    data.value = {
      ...data.value,
      ...restored,
      snapshots: [...restored.snapshots, ...data.value.snapshots],
      saved: [...restored.saved, ...data.value.saved],
    }
    alignSelection()
    await persist()
    status.value = `已恢复 ${restored.snapshots.length} 份快照和 ${restored.saved.length} 条收藏（保留原有数据）。`
  }
  return {
    data,
    ready,
    storageError,
    status,
    active,
    init,
    persist,
    addSnapshot,
    activate,
    removeSnapshot,
    saveBuild,
    restore,
  }
})
