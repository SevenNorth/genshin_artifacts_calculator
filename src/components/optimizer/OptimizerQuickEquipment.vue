<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ChevronDown, UserRound, Swords, X } from 'lucide-vue-next'
import { PopoverTrigger } from 'reka-ui'
import { Popover, PopoverContent } from '../ui/popover'
import type { Inventory, SearchConfig } from '../../domain/types'
import { characterInfo, gameName, weaponInfo } from '../../data/game'
import GameIcon from '../GameIcon.vue'
import OptimizerEquipment from './OptimizerEquipment.vue'

const props = defineProps<{ inventory: Inventory; config: SearchConfig }>()
type Selection = 'character' | 'weapon'
const active = ref<Selection | null>(null)
const character = computed(() =>
  props.inventory.characters.find((c) => c.key === props.config.characterKey),
)
const weapon = computed(() => props.inventory.weapons.find((w) => w.id === props.config.weaponId))
const characterName = computed(() =>
  character.value ? gameName('characters', character.value.key) : '选择角色',
)
const weaponName = computed(() =>
  weapon.value ? gameName('weapons', weapon.value.key) : '不装备武器',
)
function setOpen(selection: Selection, open: boolean) {
  if (open) active.value = selection
  else if (active.value === selection) active.value = null
}
watch(
  () => props.inventory,
  () => {
    active.value = null
  },
)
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
          :disabled="selection === 'weapon' && !character"
          :aria-label="
            selection === 'character'
              ? `快速切换角色：${characterName}`
              : `快速切换武器：${weaponName}`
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
          </template>
          <ChevronDown :size="12" aria-hidden="true" />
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
          :config="config"
          :selection="selection"
          @selected="active = null"
        />
      </PopoverContent>
    </Popover>
  </div>
</template>
