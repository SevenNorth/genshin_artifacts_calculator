<script setup lang="ts">
// Adapted from teyvat.me-tracker's UiStat.vue (MIT, copyright 2026 tawan475).
import { computed } from 'vue'
const props = defineProps<{
  label: string
  value?: number | string | null
  delta?: number | null
  button?: boolean
  pressed?: boolean
}>()
const interactive = computed(() => props.button || props.pressed !== undefined)
const shown = computed(() =>
  props.value == null
    ? '—'
    : typeof props.value === 'number'
      ? props.value.toLocaleString('zh-CN')
      : props.value,
)
</script>
<template>
  <component
    :is="interactive ? 'button' : 'div'"
    :type="interactive ? 'button' : undefined"
    :aria-pressed="pressed"
    class="ui-stat"
  >
    <span class="ui-stat-label"><slot name="icon" />{{ label }}</span>
    <span class="ui-stat-value">{{ shown }}</span>
    <span v-if="delta != null" class="ui-stat-delta" :class="delta >= 0 ? 'positive' : 'negative'"
      >{{ delta > 0 ? '+' : '' }}{{ delta }}</span
    >
    <slot />
  </component>
</template>
