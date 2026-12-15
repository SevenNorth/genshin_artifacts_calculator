<script setup lang="ts" generic="T extends string | number | null">
import { computed, onMounted, ref, shallowRef } from 'vue'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from './select'

export interface SelectOption<V> {
  value: V
  label: string
  disabled?: boolean
}
export interface SelectGroup<V> {
  group: string
  options: readonly SelectOption<V>[]
}

defineOptions({ inheritAttrs: false })
const props = defineProps<{
  options: readonly (SelectOption<T> | SelectGroup<T>)[]
  invalid?: boolean
  disabled?: boolean
  required?: boolean
  name?: string
}>()
const model = defineModel<T>({ required: true })
const root = ref<HTMLElement>()
const portalTarget = shallowRef<HTMLElement>()
const isGroup = (entry: SelectOption<T> | SelectGroup<T>): entry is SelectGroup<T> =>
  'group' in entry
const flatOptions = computed(() =>
  props.options.flatMap((entry) => (isGroup(entry) ? entry.options : [entry])),
)
// Reka reserves the empty string; encoding also preserves number and null values.
const encode = (value: T) => JSON.stringify(value)
const selected = computed(() => (props.required && model.value === '' ? '' : encode(model.value)))
function select(value: unknown) {
  const option = flatOptions.value.find((entry) => encode(entry.value) === value)
  if (option && !option.disabled) model.value = option.value
}
onMounted(() => {
  // Native dialogs and popovers need the menu inside their top layer.
  portalTarget.value = root.value?.closest<HTMLElement>('dialog, [popover]') ?? undefined
})
</script>

<template>
  <div ref="root" class="ui-select" :class="$attrs.class">
    <Select
      :model-value="selected"
      :disabled="disabled"
      :required="required"
      :name="name"
      @update:model-value="select"
    >
      <SelectTrigger
        v-bind="{ ...$attrs, class: undefined }"
        :aria-invalid="invalid || undefined"
        class="ui-select-trigger"
      >
        <SelectValue>{{ flatOptions.find((entry) => entry.value === model)?.label }}</SelectValue>
      </SelectTrigger>
      <SelectContent :to="portalTarget">
        <template
          v-for="entry in options"
          :key="isGroup(entry) ? `group:${entry.group}` : encode(entry.value)"
        >
          <SelectGroup v-if="isGroup(entry)">
            <SelectLabel>{{ entry.group }}</SelectLabel>
            <SelectItem
              v-for="option in entry.options"
              :key="encode(option.value)"
              :value="encode(option.value)"
              :disabled="option.disabled"
            >
              {{ option.label }}
            </SelectItem>
          </SelectGroup>
          <SelectItem v-else :value="encode(entry.value)" :disabled="entry.disabled">{{
            entry.label
          }}</SelectItem>
        </template>
      </SelectContent>
    </Select>
  </div>
</template>

<style scoped>
.ui-select {
  min-inline-size: 0;
}
.ui-select-trigger {
  inline-size: 100%;
  min-inline-size: 0;
  min-block-size: 36px;
  background: var(--surface);
  font: inherit;
  text-align: start;
}
</style>
