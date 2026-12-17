<script setup lang="ts">
import { Plus, X, SlidersHorizontal } from 'lucide-vue-next'
import { MAX_TARGETS, METRICS, type SearchConfig } from '../../domain/types'
import { metricNames } from '../../data/game'
import UiSelect from '../ui/UiSelect.vue'
import OptimizerNumberField from './OptimizerNumberField.vue'

const props = defineProps<{ config: SearchConfig }>()
function addTarget() {
  if (props.config.targets.length >= MAX_TARGETS) return
  const key = METRICS.find((key) => !props.config.targets.some((t) => t.key === key))
  if (key) props.config.targets.push({ key, min: null, max: null })
}
</script>

<template>
  <div class="optimizer-target-heading">
    <span>百分比直接填数值，留空不限</span
    ><span :class="{ 'error-message': config.targets.length > MAX_TARGETS }"
      >{{ config.targets.length }} / {{ MAX_TARGETS }}</span
    >
  </div>
  <p v-if="config.targets.length > MAX_TARGETS" class="error-message" role="alert">
    最多同时设置 5 条属性条件，请移除多余条件后计算。
  </p>
  <div class="target-header"><span>属性</span><span>下限</span><span>上限</span><span></span></div>
  <div v-for="(target, index) in config.targets" :key="index" class="target-row">
    <UiSelect
      :id="`target-${index}`"
      v-model="target.key"
      :aria-label="`第 ${index + 1} 项属性`"
      :options="
        METRICS.map((key) => ({
          value: key,
          label: metricNames[key],
          disabled: config.targets.some((t, i) => i !== index && t.key === key),
        }))
      "
    />
    <OptimizerNumberField
      :id="`min-${index}`"
      v-model="target.min"
      :label="`${metricNames[target.key]}下限`"
      :step="['hp', 'atk', 'def', 'em'].includes(target.key) ? 1 : 0.1"
    />
    <OptimizerNumberField
      :id="`max-${index}`"
      v-model="target.max"
      :label="`${metricNames[target.key]}上限`"
      :step="['hp', 'atk', 'def', 'em'].includes(target.key) ? 1 : 0.1"
    />
    <button
      type="button"
      class="icon-button"
      :aria-label="`删除${metricNames[target.key]}目标`"
      @click="config.targets.splice(index, 1)"
    >
      <X :size="15" />
    </button>
  </div>
  <button
    type="button"
    class="add-target"
    :disabled="config.targets.length >= MAX_TARGETS"
    @click="addTarget"
  >
    <Plus :size="15" />{{ config.targets.length >= MAX_TARGETS ? '已达 5 条上限' : '添加属性目标' }}
  </button>
  <div class="optimizer-ranking-settings">
    <label for="search-sort" class="optimizer-ranking-title"
      ><SlidersHorizontal :size="15" />达标后优先优化</label
    >
    <div class="sort-fields">
      <UiSelect
        id="search-sort"
        v-model="config.sortBy"
        :options="[
          { value: 'expectation', label: '攻击 × 双暴期望' },
          ...METRICS.map((key) => ({ value: key, label: metricNames[key] })),
        ]"
      />
      <UiSelect
        id="search-direction"
        v-model="config.direction"
        aria-label="优化方向"
        :options="[
          { value: 'desc', label: '越高越好' },
          { value: 'asc', label: '越低越好' },
        ]"
      />
    </div>
    <label class="checkbox-line optimizer-near-option"
      ><input
        v-model="config.includeNear"
        type="checkbox"
        aria-describedby="optimizer-near-description"
      /><span
        >达标方案不足时，补齐接近目标的方案<small
          id="optimizer-near-description"
          class="optimizer-near-description"
          >按各属性相对缺口之和衡量接近度；套装、主词条和库存范围仍严格满足。</small
        ></span
      ></label
    >
  </div>
</template>
