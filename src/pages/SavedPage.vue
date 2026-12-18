<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Bookmark, ChevronDown, ChevronLeft, ChevronRight, Trash2, UserRound, X } from 'lucide-vue-next'
import { PopoverTrigger, TooltipProvider } from 'reka-ui'
import { Popover, PopoverContent } from '../components/ui/popover'
import { useWorkspace } from '../stores/workspace'
import { defaultConfig, type Inventory, type SavedBuild } from '../domain/types'
import { characterInfo, gameName } from '../data/game'
import GameIcon from '../components/GameIcon.vue'
import OptimizerEquipment from '../components/optimizer/OptimizerEquipment.vue'
import OptimizerResultRow from '../components/optimizer/OptimizerResultRow.vue'
import SavedWeaponCard from '../components/SavedWeaponCard.vue'
import '../saved.css'

defineEmits<{ import: [] }>()
const store = useWorkspace()
const filterConfig = ref(defaultConfig())
const isPickerOpen = ref(false)
const page = ref(1)
const results = ref<HTMLElement>()
const pending = ref('')
const dialog = ref<HTMLDialogElement>()
const isDeleting = ref(false)
const error = ref('')
const characterCounts = computed(() => {
  const counts = new Map<string, { key: string; count: number; character: SavedBuild['character'] }>()
  for (const saved of store.data.saved) {
    const entry = counts.get(saved.character.key)
    if (entry) entry.count++
    else counts.set(saved.character.key, { key: saved.character.key, count: 1, character: saved.character })
  }
  return [...counts.values()].sort((a, b) => b.count - a.count || a.key.localeCompare(b.key))
})
const inventory = computed<Inventory>(() => ({
  characters: characterCounts.value.map((entry) => entry.character), weapons: [], artifacts: [],
}))
const filtered = computed(() => store.data.saved.filter((saved) =>
  !filterConfig.value.characterKey || saved.character.key === filterConfig.value.characterKey,
))
const pages = computed(() => Math.max(1, Math.ceil(filtered.value.length / 10)))
const visible = computed(() => filtered.value.slice((page.value - 1) * 10, page.value * 10))
watch(() => filterConfig.value.characterKey, () => { page.value = 1 })
watch(pages, (count) => { page.value = Math.min(page.value, count) })
watch([characterCounts, isDeleting], ([entries, deleting]) => {
  if (!deleting && !entries.some((entry) => entry.key === filterConfig.value.characterKey)) filterConfig.value.characterKey = ''
})
watch([page, () => filterConfig.value.characterKey], () => {
  if (results.value) results.value.scrollTop = 0
}, { flush: 'post' })
function askRemove(id: string) {
  pending.value = id
  error.value = ''
  dialog.value?.showModal()
}
async function deleteSaved() {
  const index = store.data.saved.findIndex((saved) => saved.id === pending.value)
  if (index < 0) return
  const saved = store.data.saved[index]!
  isDeleting.value = true
  store.data.saved.splice(index, 1)
  try {
    await store.persist()
    dialog.value?.close()
  } catch {
    store.data.saved.splice(index, 0, saved)
    error.value = '删除失败，收藏已恢复，请重试。'
  } finally {
    isDeleting.value = false
  }
}
async function saveName() {
  error.value = ''
  try { await store.persist() }
  catch { error.value = '方案名称保存失败，请重试。' }
}
</script>

<template>
  <div class="saved-page">
    <div class="saved-toolbar panel">
      <div class="saved-statistics">
        <span class="saved-total">已收藏 <strong>{{ store.data.saved.length }}</strong> 套方案</span>
        <div class="saved-filters">
          <Popover v-model:open="isPickerOpen">
            <PopoverTrigger as-child>
              <button type="button" class="optimizer-quick-trigger" aria-label="按角色筛选收藏">
                <GameIcon
                  v-if="filterConfig.characterKey"
                  kind="character"
                  :item-key="filterConfig.characterKey"
                  :rarity="characterInfo(filterConfig.characterKey)?.rarity"
                  :label="gameName('characters', filterConfig.characterKey)"
                />
                <UserRound v-else :size="24" aria-hidden="true" />
                <span>{{ filterConfig.characterKey ? gameName('characters', filterConfig.characterKey) : '全部角色' }}</span>
                <ChevronDown :size="12" aria-hidden="true" />
              </button>
            </PopoverTrigger>
            <PopoverContent class="optimizer-equipment-popover" align="start" :side-offset="10" :collision-padding="12" aria-label="筛选收藏角色" :aria-labelledby="undefined">
              <button type="button" class="icon-button optimizer-quick-close" aria-label="关闭角色筛选" @click="isPickerOpen = false"><X :size="16" /></button>
              <OptimizerEquipment :inventory="inventory" :config="filterConfig" selection="character" character-filter @selected="isPickerOpen = false" />
            </PopoverContent>
          </Popover>
          <button v-if="filterConfig.characterKey" type="button" class="text-button" @click="filterConfig.characterKey = ''">清除筛选</button>
          <span class="muted">{{ filtered.length }} 套方案</span>
        </div>
        <div class="saved-top-characters" aria-label="收藏方案最多的角色">
          <span class="muted">收藏最多</span>
          <span v-if="!characterCounts.length" class="muted">暂无收藏</span>
          <span v-for="entry in characterCounts.slice(0, 3)" :key="entry.key" class="saved-character-count">
            <GameIcon kind="character" :item-key="entry.key" :rarity="characterInfo(entry.key)?.rarity" />
            {{ gameName('characters', entry.key) }} <strong>{{ entry.count }} 套</strong>
          </span>
        </div>
      </div>
    </div>
    <p v-if="error" role="alert" class="saved-error">{{ error }}</p>
    <div ref="results" class="saved-results">
      <div v-if="!store.data.saved.length" class="panel empty-state">
        <Bookmark :size="38" /><h2>把喜欢的配装留在这里</h2>
        <p>计算完成后，点击方案上的 "收藏"。</p>
        <RouterLink to="/optimizer" class="primary">去计算配装</RouterLink>
      </div>
      <div v-else-if="!filtered.length" class="panel empty-state">没有符合筛选的收藏方案。</div>
      <TooltipProvider :delay-duration="200">
        <div v-for="(saved, index) in visible" :key="saved.id" class="saved-entry">
          <div class="saved-heading">
            <GameIcon kind="character" :item-key="saved.character.key" :rarity="characterInfo(saved.character.key)?.rarity" />
            <label :for="`saved-${saved.id}`" class="visually-hidden">收藏方案名称</label>
            <input :id="`saved-${saved.id}`" v-model="saved.name" maxlength="120" @change="saveName" />
            <span>{{ gameName('characters', saved.character.key) }}</span>
            <span>{{ new Date(saved.savedAt).toLocaleString('zh-CN') }}</span>
            <button type="button" class="icon-button danger" :disabled="isDeleting" :aria-label="`删除收藏 ${saved.name}`" @click="askRemove(saved.id)"><Trash2 :size="17" /></button>
          </div>
          <OptimizerResultRow :build="{ ...saved, rank: (page - 1) * 10 + index + 1 }" :character="saved.character" :is-saved="true" :is-saving="false" hide-save show-artifact-details>
            <template #weapon><SavedWeaponCard :weapon="saved.weapon" /></template>
          </OptimizerResultRow>
        </div>
      </TooltipProvider>
    </div>
    <div class="pagination">
      <span>共 {{ filtered.length }} 套</span>
      <button type="button" class="icon-button" aria-label="上一页" :disabled="page <= 1" @click="page--"><ChevronLeft :size="17" /></button>
      <span>{{ page }} / {{ pages }}</span>
      <button type="button" class="icon-button" aria-label="下一页" :disabled="page >= pages" @click="page++"><ChevronRight :size="17" /></button>
    </div>
    <dialog ref="dialog" class="confirm-dialog" aria-labelledby="remove-saved-title" @cancel="isDeleting && $event.preventDefault()">
      <h2 id="remove-saved-title">删除这条收藏？</h2>
      <p>只删除收藏方案，不影响快照与原始装备。</p>
      <p v-if="error" role="alert" class="saved-error">{{ error }}</p>
      <div class="dialog-bottom">
        <button type="button" class="secondary" :disabled="isDeleting" @click="dialog?.close()">取消</button>
        <button type="button" class="danger-button" :disabled="isDeleting" @click="deleteSaved">{{ isDeleting ? '删除中' : '确认删除' }}</button>
      </div>
    </dialog>
  </div>
</template>
