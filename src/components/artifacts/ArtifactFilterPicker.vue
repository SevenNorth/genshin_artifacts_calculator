<script setup lang="ts">
import { computed, ref } from 'vue'
import { ChevronDown, Gem, UserRound } from 'lucide-vue-next'
import { PopoverTrigger } from 'reka-ui'
import { Popover, PopoverContent } from '../ui/popover'
import GameIcon from '../GameIcon.vue'
import { t } from '../../i18n'

const props = defineProps<{
  title: string
  kind: 'artifact' | 'character'
  options: readonly { key: string; name: string; count: number }[]
}>()
const selected = defineModel<string[]>({ required: true })
const open = defineModel<boolean>('open', { default: false })
const query = ref('')
const shown = computed(() =>
  props.options.filter((option) =>
    `${option.name} ${option.key}`.toLowerCase().includes(query.value.trim().toLowerCase()),
  ),
)
</script>

<template>
  <Popover v-model:open="open">
    <PopoverTrigger as-child
      ><button
        type="button"
        class="relic-picker-trigger"
        :class="{ active: selected.length > 0 }"
        :aria-label="title"
      >
        <Gem v-if="kind === 'artifact'" :size="16" /><UserRound v-else :size="16" />{{ title
        }}<span v-if="selected.length" class="relic-picker-count">{{ selected.length }}</span
        ><ChevronDown :size="14" /></button
    ></PopoverTrigger>
    <PopoverContent
      class="relic-picker-panel"
      align="end"
      :aria-label="title"
      :aria-labelledby="undefined"
    >
      <label class="visually-hidden" :for="`artifact-picker-${kind}`"
        >{{ t('search') }} {{ title }}</label
      ><input
        :id="`artifact-picker-${kind}`"
        v-model="query"
        type="search"
        :placeholder="t('search')"
        autocomplete="off"
      />
      <div class="relic-picker-options">
        <label v-for="option in shown" :key="option.key"
          ><input v-model="selected" type="checkbox" :value="option.key" /><GameIcon
            :kind="kind"
            :item-key="option.key"
            :rarity="0"
          /><span>{{ option.name }}</span
          ><small>{{ option.count }}</small></label
        >
        <p v-if="!shown.length" class="muted">{{ t('artifactNoMatches') }}</p>
      </div>
      <footer>
        <button type="button" class="text-button" @click="selected = []">{{ t('clear') }}</button
        ><button type="button" class="secondary" @click="open = false">
          {{ t('artifactDone') }}
        </button>
      </footer>
    </PopoverContent>
  </Popover>
</template>
