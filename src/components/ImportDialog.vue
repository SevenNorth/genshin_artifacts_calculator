<script setup lang="ts">
import { ref } from 'vue'
import { FileJson, Upload, X, HardDrive, Download } from 'lucide-vue-next'
import { createSnapshot, downloadJson, object } from '../domain/import'
import { useWorkspace } from '../stores/workspace'
const store = useWorkspace()
const dialog = ref<HTMLDialogElement>()
const fileInput = ref<HTMLInputElement>()
const busy = ref(false),
  error = ref(''),
  drag = ref(false)
function open() {
  error.value = ''
  dialog.value?.showModal()
}
function drop(event: DragEvent) {
  drag.value = false
  importFile(event.dataTransfer?.files[0])
}
defineExpose({ open })
async function importFile(file?: File) {
  if (!file || busy.value) return
  error.value = ''
  busy.value = true
  try {
    if (file.size > 64 * 1024 * 1024) throw new Error('文件超过 64 MB，请导入较小的 JSON 文件。')
    let parsed: unknown
    try {
      parsed = JSON.parse((await file.text()).replace(/^\uFEFF/, ''))
    } catch {
      throw new Error('JSON 无法解析，请检查文件是否完整。')
    }
    if (object(parsed) && parsed.app === 'genshin_artifacts_calculator') await store.restore(parsed)
    else await store.addSnapshot(createSnapshot(parsed, file.name))
    dialog.value?.close()
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  } finally {
    busy.value = false
    if (fileInput.value) fileInput.value.value = ''
  }
}
function backup() {
  downloadJson(
    { app: 'genshin_artifacts_calculator', ...store.data },
    `gi-gear-backup-${new Date().toISOString().slice(0, 10)}.json`,
  )
}
</script>
<template>
  <dialog
    ref="dialog"
    aria-labelledby="import-title"
    class="import-dialog"
    @cancel="busy ? $event.preventDefault() : null"
  >
    <div class="dialog-top">
      <h2 id="import-title">导入数据</h2>
      <button
        type="button"
        class="icon-button"
        aria-label="关闭导入"
        :disabled="busy"
        @click="dialog?.close()"
      >
        <X :size="20" />
      </button>
    </div>
    <p class="muted">支持 GOOD、Leyline JSON，以及本工具的完整备份。</p>
    <div
      class="dropzone"
      :class="{ dragging: drag }"
      @dragover.prevent="drag = true"
      @dragleave="drag = false"
      @drop.prevent="drop"
    >
      <Upload :size="30" /><strong>{{ busy ? '正在验证并保存…' : '将 JSON 文件拖到这里' }}</strong
      ><span>最大 64 MB · 每次导入保存为独立快照</span>
      <button type="button" class="primary" :disabled="busy" @click="fileInput?.click()">
        选择文件并导入
      </button>
      <input
        ref="fileInput"
        class="visually-hidden"
        type="file"
        accept=".json,application/json"
        tabindex="-1"
        aria-label="导入 JSON 文件"
        @change="importFile(($event.target as HTMLInputElement).files?.[0])"
      />
    </div>
    <p v-if="error" class="error-message" role="alert">{{ error }}</p>
    <div class="local-note">
      <HardDrive :size="18" />
      <p>
        账号数据只保存在当前浏览器的 IndexedDB
        中，不上传服务器。清理网站数据会清除记录，请定期导出备份。装备图片需要联网加载。
      </p>
    </div>
    <div v-if="store.data.snapshots.length" class="dialog-bottom">
      <button type="button" class="text-button" @click="backup">
        <Download :size="16" />导出当前工作空间完整备份
      </button>
    </div>
  </dialog>
</template>
