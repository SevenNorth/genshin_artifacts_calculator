<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ChevronDown, UserRound, Swords, X, Lock } from 'lucide-vue-next'
import { PopoverTrigger } from 'reka-ui'
import { Popover, PopoverContent } from '../ui/popover'
import type { Inventory, SearchConfig } from '../../domain/types'
import { characterInfo, gameName, weaponInfo } from '../../data/game'
import GameIcon from '../GameIcon.vue'
import OptimizerEquipment from './OptimizerEquipment.vue'

const props = defineProps<{
  inventory: Inventory
  config: SearchConfig
  preview?: boolean
  disabled?: boolean
  searchWeaponId?: string
}>()
const emit = defineEmits<{ previewWeapon: [id: string] }>()
type Selection = 'character' | 'weapon'
const active = ref<Selection | null>(null)
// 结果选择器只提交武器 ID，不能直接修改传入的报告预览条件。
const pickerConfig = computed(() => (props.preview ? { ...props.config } : props.config))
const character = computed(() =>
  props.inventory.characters.find((c) => c.key === props.config.characterKey),
)
const weapon = computed(() => props.inventory.weapons.find((w) => w.id === props.config.weaponId))
const characterName = computed(() =>
  character.value
    ? gameName('characters', character.value.key)
    : props.preview
      ? '暂无计算角色'
      : '选择角色',
)
const weaponName = computed(() =>
  weapon.value
    ? gameName('weapons', weapon.value.key)
    : props.preview && !character.value
      ? '暂无计算武器'
      : '不装备武器',
)
const isWeaponPreview = computed(
  () =>
    props.preview &&
    props.searchWeaponId !== undefined &&
    props.config.weaponId !== props.searchWeaponId,
)
function isDisabled(selection: Selection) {
  return props.disabled || (selection === 'character' ? props.preview : !character.value)
}
function setOpen(selection: Selection, open: boolean) {
  if (open && !isDisabled(selection)) active.value = selection
  else if (active.value === selection) active.value = null
}
function onSelected() {
  if (props.preview) emit('previewWeapon', pickerConfig.value.weaponId)
  active.value = null
}
defineExpose({ openSelection: (selection: Selection) => setOpen(selection, true) })
watch([() => props.inventory, () => props.disabled, () => props.preview], () => {
  active.value = null
})
</script>

<template>
  <div class="optimizer-quick-equipment" aria-label="当前角色与武器">
    <span class="optimizer-quick-divider" aria-hidden="true"></span>
    <Popover
      v-for="selection in ['character', 'weapon'] as const"
      :key="selection"
      :open="active === selection"
      @update:open="setOpen(selection, $event)"
    >
      <PopoverTrigger as-child>
        <button
          type="button"
          class="optimizer-quick-trigger"
          :disabled="isDisabled(selection)"
          :aria-label="
            selection === 'character'
              ? `${preview ? '本次计算角色' : '快速切换角色'}：${characterName}`
              : `${preview ? '预览武器' : '快速切换武器'}：${weaponName}`
          "
        >
          <template v-if="selection === 'character'">
            <GameIcon
              v-if="character"
              kind="character"
              :item-key="character.key"
              :rarity="characterInfo(character.key)?.rarity"
              :label="characterName"
            />
            <UserRound v-else :size="24" aria-hidden="true" />
            <span>{{ characterName }}</span>
          </template>
          <template v-else>
            <GameIcon
              v-if="weapon"
              kind="weapon"
              :item-key="weapon.key"
              :ascension="weapon.ascension"
              :rarity="weaponInfo(weapon.key)?.rarity"
              :label="weaponName"
            />
            <Swords v-else :size="24" aria-hidden="true" />
            <span>{{ weaponName }}</span>
            <small v-if="isWeaponPreview" class="optimizer-preview-label">预览</small>
          </template>
          <Lock v-if="selection === 'character' && preview" :size="12" aria-hidden="true" />
          <ChevronDown v-else :size="12" aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        class="optimizer-equipment-popover"
        align="start"
        :side-offset="10"
        :collision-padding="12"
        :aria-label="selection === 'character' ? '快速选择角色' : '快速选择武器'"
        :aria-labelledby="undefined"
      >
        <button
          type="button"
          class="icon-button optimizer-quick-close"
          :aria-label="selection === 'character' ? '关闭角色选择' : '关闭武器选择'"
          @click="active = null"
        >
          <X :size="16" />
        </button>
        <OptimizerEquipment
          :inventory="inventory"
          :config="pickerConfig"
          :selection="selection"
          @selected="onSelected"
        />
      </PopoverContent>
    </Popover>
    <button
      v-if="isWeaponPreview"
      type="button"
      class="text-button optimizer-restore-weapon"
      :disabled="disabled"
      @click="emit('previewWeapon', searchWeaponId!)"
    >
      恢复搜索武器
    </button>
  </div>
</template>
