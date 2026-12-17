<script setup lang="ts">
import {
  NumberFieldRoot,
  NumberFieldInput,
  NumberFieldIncrement,
  NumberFieldDecrement,
} from 'reka-ui'
import { Plus, Minus } from 'lucide-vue-next'

withDefaults(
  defineProps<{
    id: string
    label: string
    min?: number
    max?: number
    step?: number
    placeholder?: string
  }>(),
  { min: 0, step: 1, placeholder: '不限' },
)
const model = defineModel<number | null>({ required: true })
function update(value: number | undefined) {
  model.value = typeof value === 'number' && Number.isFinite(value) ? value : null
}
</script>

<template>
  <NumberFieldRoot
    :id="id"
    :model-value="model ?? NaN"
    :min="min"
    :max="max"
    :step="step"
    :format-options="{ maximumFractionDigits: 10, useGrouping: false }"
    disable-wheel-change
    class="optimizer-bound-field"
    @update:model-value="update"
  >
    <NumberFieldDecrement class="optimizer-bound-step" :aria-label="`减少${label}`"
      ><Minus :size="12"
    /></NumberFieldDecrement>
    <NumberFieldInput :aria-label="label" :placeholder="placeholder" />
    <NumberFieldIncrement class="optimizer-bound-step" :aria-label="`增加${label}`"
      ><Plus :size="12"
    /></NumberFieldIncrement>
  </NumberFieldRoot>
</template>
