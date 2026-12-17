<script setup lang="ts">
import { computed } from 'vue'
import { METRICS, type Inventory, type Metric, type SearchConfig } from '../../domain/types'
import { validateConfigStep } from '../../domain/solver'
import { characterInfo, formatMetric, metricNames, panel } from '../../data/game'

const props = defineProps<{ config: SearchConfig; inventory: Inventory }>()
const baseline = computed(() => {
  try {
    validateConfigStep(props.inventory, props.config, 0)
    const character = props.inventory.characters.find((c) => c.key === props.config.characterKey)!
    const weapon = props.inventory.weapons.find((w) => w.id === props.config.weaponId) ?? null
    return {
      stats: panel(character, weapon, []),
      element: characterInfo(character.key)?.element?.toLowerCase(),
    }
  } catch (cause) {
    return { error: cause instanceof Error ? cause.message : String(cause) }
  }
})
const overviewMetrics = computed<Metric[]>(() => {
  const keys: Metric[] = ['hp', 'atk', 'def', 'critRate', 'critDmg', 'em']
  const element = baseline.value.element
  if (element && METRICS.includes(element as Metric)) keys.push(element as Metric)
  return keys
})
function range(key: Metric) {
  const target = props.config.targets.find((t) => t.key === key)
  if (!target || (target.min === null && target.max === null)) return '不限'
  if (target.min !== null && target.max !== null) {
    if (target.min > target.max) return '范围无效'
    if (target.min === target.max) return formatMetric(key, target.min)
    return `${formatMetric(key, target.min)} ～ ${formatMetric(key, target.max)}`
  }
  return target.min !== null
    ? `≥ ${formatMetric(key, target.min)}`
    : `≤ ${formatMetric(key, target.max!)}`
}
</script>

<template>
  <p v-if="baseline.error" class="error-message" role="status">{{ baseline.error }}</p>
  <table class="optimizer-panel-comparison" aria-label="基础面板与目标范围对照">
    <colgroup>
      <col style="width: 28%" />
      <col style="width: 30%" />
      <col style="width: 42%" />
    </colgroup>
    <thead>
      <tr>
        <th scope="col">属性</th>
        <th scope="col">角色 + 武器</th>
        <th scope="col">目标范围</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="key in overviewMetrics" :key="key" :data-metric="key">
        <th scope="row">{{ metricNames[key] }}</th>
        <td>{{ baseline.stats ? formatMetric(key, baseline.stats[key]) : '未提供' }}</td>
        <td :class="{ 'has-target': range(key) !== '不限' }">{{ range(key) }}</td>
      </tr>
    </tbody>
  </table>
</template>
