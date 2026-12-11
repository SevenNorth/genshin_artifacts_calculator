<script setup lang="ts">
import { ref } from 'vue'
import { Bookmark, Trash2 } from 'lucide-vue-next'
import { useWorkspace } from '../stores/workspace'
import BuildCard from '../components/BuildCard.vue'
defineEmits<{ import: [] }>()
const store = useWorkspace()
const pending = ref(''),
  dialog = ref<HTMLDialogElement>()
function askRemove(id: string) {
  pending.value = id
  dialog.value?.showModal()
}
async function remove() {
  store.data.saved = store.data.saved.filter((s) => s.id !== pending.value)
  await store.persist().catch(() => {})
  dialog.value?.close()
}
</script>
<template>
  <div v-if="!store.data.saved.length" class="panel empty-state">
    <Bookmark :size="38" />
    <h2>把喜欢的配装留在这里</h2>
    <p>计算完成后，点击方案上的“收藏”。</p>
    <RouterLink to="/optimizer" class="primary">去计算配装</RouterLink>
  </div>
  <div v-for="(s, i) in store.data.saved" :key="s.id" class="saved-entry">
    <div class="saved-heading">
      <label :for="`saved-${s.id}`" class="visually-hidden">收藏方案名称</label
      ><input
        :id="`saved-${s.id}`"
        v-model="s.name"
        maxlength="120"
        @change="store.persist().catch(() => {})"
      /><span>{{ new Date(s.savedAt).toLocaleString('zh-CN') }}</span
      ><button
        type="button"
        class="icon-button danger"
        :aria-label="`删除收藏 ${s.name}`"
        @click="askRemove(s.id)"
      >
        <Trash2 :size="17" />
      </button>
    </div>
    <BuildCard
      :result="s.result"
      :artifacts="s.artifacts"
      :config="s.config"
      :character="s.character"
      :weapon="s.weapon"
      :rank="i + 1"
      saved
    />
  </div>
  <dialog ref="dialog" class="confirm-dialog" aria-labelledby="remove-saved-title">
    <h2 id="remove-saved-title">删除这条收藏？</h2>
    <p>只删除收藏方案，不影响快照与原始装备。</p>
    <div class="dialog-bottom">
      <button type="button" class="secondary" @click="dialog?.close()">取消</button
      ><button type="button" class="danger-button" @click="remove">确认删除</button>
    </div>
  </dialog>
</template>
