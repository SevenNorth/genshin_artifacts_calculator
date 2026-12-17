<script setup lang="ts">
import { computed, ref } from 'vue'
import { ChevronDown, Gem } from 'lucide-vue-next'
import {
  PopoverTrigger,
  HoverCardRoot,
  HoverCardTrigger,
  HoverCardPortal,
  HoverCardContent,
} from 'reka-ui'
import { Popover, PopoverContent } from '../ui/popover'
import { gameName } from '../../data/game'
import GameIcon from '../GameIcon.vue'
import OptimizerSetEffect from './OptimizerSetEffect.vue'

const props = withDefaults(
  defineProps<{
    id: string
    title: string
    sets: readonly string[]
    disabledKey?: string
    placeholder?: string
  }>(),
  { placeholder: '选择套装' },
)
const selected = defineModel<string>({ required: true })
const open = ref(false)
const hovered = ref(false)
const query = ref('')
const shown = computed(() =>
  props.sets.filter((key) =>
    `${gameName('sets', key)} ${key}`.toLowerCase().includes(query.value.trim().toLowerCase()),
  ),
)
function select(key: string) {
  selected.value = key
  open.value = false
  hovered.value = false
}
</script>
<template>
  <Popover v-model:open="open">
    <HoverCardRoot
      :open="hovered && !open && !!selected"
      :open-delay="120"
      :close-delay="150"
      @update:open="hovered = $event"
    >
      <HoverCardTrigger as-child
        ><PopoverTrigger as-child
          ><button
            :id="id"
            type="button"
            class="optimizer-set-trigger"
            :aria-label="`${title}：${selected ? gameName('sets', selected) : placeholder}`"
          >
            <GameIcon
              v-if="selected"
              kind="artifact"
              :item-key="selected"
              slot="flower"
              :rarity="0"
            /><span v-else class="optimizer-set-placeholder"><Gem :size="23" /></span>
            <span class="optimizer-set-trigger-name" :class="{ 'is-placeholder': !selected }">{{
              selected ? gameName('sets', selected) : placeholder
            }}</span
            ><ChevronDown :size="16" /></button></PopoverTrigger
      ></HoverCardTrigger>
      <HoverCardPortal
        ><HoverCardContent
          class="optimizer-set-effects"
          side="right"
          :side-offset="8"
          :collision-padding="10"
          role="tooltip"
          :aria-label="selected ? `${gameName('sets', selected)}套装效果` : undefined"
          ><OptimizerSetEffect v-if="selected" :set-key="selected" /></HoverCardContent
      ></HoverCardPortal>
    </HoverCardRoot>
    <PopoverContent
      class="optimizer-set-picker-panel"
      align="start"
      :aria-label="title"
      :aria-labelledby="undefined"
    >
      <label :for="`${id}-search`" class="visually-hidden">搜索套装</label
      ><input
        :id="`${id}-search`"
        v-model="query"
        type="search"
        placeholder="搜索套装"
        autocomplete="off"
      />
      <div class="optimizer-set-options">
        <HoverCardRoot v-for="key in shown" :key="key" :open-delay="120" :close-delay="150">
          <HoverCardTrigger as-child
            ><button
              type="button"
              class="optimizer-set-option"
              :aria-label="`选择套装 ${gameName('sets', key)}`"
              :aria-pressed="selected === key"
              :disabled="key === disabledKey"
              @click="select(key)"
            >
              <GameIcon kind="artifact" :item-key="key" slot="flower" :rarity="0" /><span>{{
                gameName('sets', key)
              }}</span>
            </button></HoverCardTrigger
          >
          <HoverCardPortal
            ><HoverCardContent
              class="optimizer-set-effects"
              side="right"
              :side-offset="8"
              :collision-padding="10"
              role="tooltip"
              :aria-label="`${gameName('sets', key)}套装效果`"
              ><OptimizerSetEffect :set-key="key" /></HoverCardContent
          ></HoverCardPortal>
        </HoverCardRoot>
      </div>
      <p v-if="!shown.length" class="muted">没有匹配的套装。</p>
    </PopoverContent>
  </Popover>
</template>
