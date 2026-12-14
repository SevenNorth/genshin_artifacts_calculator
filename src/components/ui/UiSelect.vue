<script setup lang="ts" generic="T extends string | number | null">
import { ChevronDown } from 'lucide-vue-next'

export interface SelectOption<V> {
  value: V
  label: string
}
export interface SelectGroup<V> {
  group: string
  options: readonly SelectOption<V>[]
}

// Adapted from Teyvat.me's native select; see THIRD_PARTY_NOTICES.md.
defineOptions({ inheritAttrs: false })
defineProps<{ options: readonly (SelectOption<T> | SelectGroup<T>)[]; invalid?: boolean }>()
const model = defineModel<T>({ required: true })
const isGroup = (entry: SelectOption<T> | SelectGroup<T>): entry is SelectGroup<T> =>
  'group' in entry
</script>

<template>
  <div class="ui-select" :class="$attrs.class">
    <select
      v-bind="{ ...$attrs, class: undefined }"
      v-model="model"
      :aria-invalid="invalid || undefined"
    >
      <template
        v-for="entry in options"
        :key="isGroup(entry) ? `group:${entry.group}` : String(entry.value)"
      >
        <optgroup v-if="isGroup(entry)" :label="entry.group">
          <option v-for="option in entry.options" :key="String(option.value)" :value="option.value">
            {{ option.label }}
          </option>
        </optgroup>
        <option v-else :value="entry.value">{{ entry.label }}</option>
      </template>
    </select>
    <ChevronDown :size="16" class="ui-select-chevron" aria-hidden="true" />
  </div>
</template>

<style scoped>
.ui-select {
  position: relative;
  min-inline-size: 0;
}
.ui-select select {
  appearance: none;
  padding-inline: 12px 36px;
  border-radius: 6px;
  box-shadow: 0 1px 2px #0f172a0d;
}
.ui-select select:focus-visible {
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--accent) 18%, transparent);
}
.ui-select select[aria-invalid='true'] {
  border-color: #dc2626;
}
.ui-select-chevron {
  position: absolute;
  inset-inline-end: 12px;
  inset-block-start: 50%;
  transform: translateY(-50%);
  pointer-events: none;
  color: var(--muted);
}
@media (forced-colors: active) {
  .ui-select select:focus-visible {
    box-shadow: none;
  }
}
</style>
