<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { Plus, X, RotateCcw } from 'lucide-vue-next'
import { filterPool, validateConfigStep } from '../../domain/solver'
import { METRICS, SLOTS, type Inventory, type SearchConfig } from '../../domain/types'
import { gameName, mainOptions, metricNames, slotNames, statName } from '../../data/game'
import UiSelect from '../ui/UiSelect.vue'
import OptimizerEquipment from './OptimizerEquipment.vue'
import OptimizerSetPicker from './OptimizerSetPicker.vue'
import { Separator } from '../ui/separator'

const props = defineProps<{
  config: SearchConfig
  inventory: Inventory
  running: boolean
}>()
const emit = defineEmits<{ run: []; reset: [] }>()
const step = defineModel<number>('step', { required: true })
const error = ref('')
const failedStep = defineModel<number | undefined>('failedStep')
const editor = ref<HTMLElement>()
const sets = computed(() =>
  [...new Set(props.inventory.artifacts.map((a) => a.setKey))].sort((a, b) =>
    gameName('sets', a).localeCompare(gameName('sets', b), 'zh-CN'),
  ),
)
const pools = computed(() => filterPool(props.inventory, props.config))

async function showError(index: number, cause: unknown) {
  const targetStep = index === 0 ? 0 : 1
  step.value = targetStep
  failedStep.value = targetStep
  error.value = cause instanceof Error ? cause.message : String(cause)
  await nextTick()
  editor.value
    ?.querySelector<HTMLElement>(
      `[data-config-group="${index}"] .optimizer-equipment-card:not(:disabled), [data-config-group="${index}"] .optimizer-set-trigger, [data-config-group="${index}"] button[role="combobox"], [data-config-group="${index}"] input:not([type="hidden"])`,
    )
    ?.focus()
}
async function next() {
  try {
    validateConfigStep(props.inventory, props.config, step.value)
    error.value = ''
    failedStep.value = undefined
    step.value = 1
  } catch (cause) {
    await showError(step.value, cause)
  }
}
async function submit() {
  if (props.running) return
  for (let index = 0; index < 4; index++) {
    try {
      validateConfigStep(props.inventory, props.config, index)
    } catch (cause) {
      await showError(index, cause)
      return
    }
  }
  error.value = ''
  failedStep.value = undefined
  emit('run')
}
function numberValue(event: Event) {
  const value = (event.target as HTMLInputElement).value
  return value === '' ? null : Number(value)
}
function addTarget() {
  const key = METRICS.find((key) => !props.config.targets.some((t) => t.key === key))
  if (key) props.config.targets.push({ key, min: null, max: null })
}
function toggleMain(slot: 'sands' | 'goblet' | 'circlet', key: string) {
  const selected = props.config.mains[slot]
  props.config.mains[slot] = selected.includes(key)
    ? selected.filter((value) => value !== key)
    : [...selected, key]
}
function reset() {
  emit('reset')
  error.value = ''
  failedStep.value = undefined
  step.value = 0
}
defineExpose({ reset })
</script>

<template>
  <form id="optimizer-config-form" class="optimizer-config" novalidate @submit.prevent="submit">
    <div class="optimizer-config-body">
      <div ref="editor" class="optimizer-editor panel">
        <p v-if="error" class="error-message" role="alert">{{ error }}</p>
        <section
          v-show="step === 0"
          class="config-section optimizer-equipment-step"
          data-step="0"
          data-config-group="0"
          aria-label="角色与武器"
        >
          <OptimizerEquipment :inventory="inventory" :config="config" />
        </section>
        <div v-show="step === 1" class="optimizer-condition-columns" data-step="1">
          <fieldset class="config-section optimizer-condition-panel" data-config-group="1">
            <legend>套装与主词条</legend>
            <div class="segmented">
              <label
                v-for="item in [
                  ['four', '四件套'],
                  ['twoTwo', '2 + 2'],
                  ['any', '散件'],
                ] as const"
                :key="item[0]"
                :class="{ selected: config.setMode === item[0] }"
                ><input v-model="config.setMode" type="radio" name="setMode" :value="item[0]" />{{
                  item[1]
                }}</label
              >
            </div>
            <div
              v-if="config.setMode !== 'any'"
              class="optimizer-set-selections"
              :class="{ paired: config.setMode === 'twoTwo' }"
            >
              <OptimizerSetPicker
                id="set-a"
                v-model="config.setA"
                :title="config.setMode === 'four' ? '目标四件套' : '第一套（两件）'"
                :placeholder="config.setMode === 'four' ? '选择四件套' : '选择第一套'"
                :sets="sets"
              />
              <OptimizerSetPicker
                v-if="config.setMode === 'twoTwo'"
                id="set-b"
                v-model="config.setB"
                title="第二套（两件）"
                placeholder="选择第二套"
                :sets="sets"
                :disabled-key="config.setA"
              />
            </div>
            <p class="field-note">散件位置自由组合。主词条可多选，未选择表示不限。</p>
            <fieldset
              v-for="slot in ['sands', 'goblet', 'circlet'] as const"
              :key="slot"
              class="main-stat-group"
              :data-main-slot="slot"
            >
              <legend>
                {{ slotNames[slot] }}
                <span class="optimizer-main-stat-actions"
                  ><small>{{
                    config.mains[slot].length ? `已选 ${config.mains[slot].length} 项` : '不限'
                  }}</small
                  ><Separator
                    v-if="config.mains[slot].length"
                    orientation="vertical"
                    class="optimizer-main-stat-separator"
                  /><button
                    v-if="config.mains[slot].length"
                    type="button"
                    class="text-button"
                    :aria-label="`重置${slotNames[slot]}主词条`"
                    @click="config.mains[slot] = []"
                  >
                    <RotateCcw :size="13" aria-hidden="true" />重置
                  </button></span
                >
              </legend>
              <div class="chips">
                <button
                  v-for="key in mainOptions[slot]"
                  :key="key"
                  type="button"
                  class="optimizer-main-stat-chip"
                  :aria-pressed="config.mains[slot].includes(key)"
                  @click="toggleMain(slot, key)"
                >
                  {{ statName(key) }}
                </button>
              </div>
            </fieldset>
          </fieldset>
          <fieldset class="config-section optimizer-condition-panel" data-config-group="2">
            <legend>最终面板属性目标</legend>
            <p class="field-note">百分比直接填数值，如充能 180。留空表示不限制。</p>
            <div class="target-header">
              <span>属性</span><span>下限</span><span>上限</span><span></span>
            </div>
            <div v-for="(target, index) in config.targets" :key="index" class="target-row">
              <label :for="`target-${index}`" class="visually-hidden"
                >第 {{ index + 1 }} 项属性</label
              >
              <UiSelect
                :id="`target-${index}`"
                v-model="target.key"
                :options="
                  METRICS.map((key) => ({
                    value: key,
                    label: metricNames[key],
                    disabled: config.targets.some((t, i) => i !== index && t.key === key),
                  }))
                "
              />
              <label :for="`min-${index}`" class="visually-hidden"
                >{{ metricNames[target.key] }}下限</label
              >
              <input
                :id="`min-${index}`"
                type="number"
                min="0"
                step="any"
                placeholder="不限"
                :value="target.min ?? ''"
                @input="target.min = numberValue($event)"
              />
              <label :for="`max-${index}`" class="visually-hidden"
                >{{ metricNames[target.key] }}上限</label
              >
              <input
                :id="`max-${index}`"
                type="number"
                min="0"
                step="any"
                placeholder="不限"
                :value="target.max ?? ''"
                @input="target.max = numberValue($event)"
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
              :disabled="config.targets.length >= METRICS.length"
              @click="addTarget"
            >
              <Plus :size="15" />添加属性目标
            </button>
            <label for="search-sort">达标后优先优化</label>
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
            <label class="checkbox-line"
              ><input
                v-model="config.includeNear"
                type="checkbox"
              />达标方案不足时，用接近目标的方案补齐</label
            >
            <p class="field-note">
              接近度按各属性相对缺口之和计算，套装、主词条和库存范围始终严格满足。
            </p>
          </fieldset>
          <fieldset class="config-section optimizer-condition-panel" data-config-group="3">
            <legend>圣遗物库存范围</legend>
            <div class="rarity-options">
              <label
                v-for="rarity in [5, 4, 3, 2, 1]"
                :key="rarity"
                class="chip"
                :class="{ checked: config.rarities.includes(rarity) }"
                ><input v-model="config.rarities" type="checkbox" :value="rarity" />{{
                  rarity
                }}
                ★</label
              >
            </div>
            <div class="two-fields">
              <div>
                <label for="min-level">最低等级</label
                ><input
                  id="min-level"
                  v-model.number="config.minLevel"
                  type="number"
                  min="0"
                  max="20"
                />
              </div>
              <div>
                <label for="max-level">最高等级</label
                ><input
                  id="max-level"
                  v-model.number="config.maxLevel"
                  type="number"
                  min="0"
                  max="20"
                />
              </div>
            </div>
            <label for="equipped">装备状态</label>
            <UiSelect
              id="equipped"
              v-model="config.equipped"
              :options="[
                { value: 'all', label: '全部圣遗物' },
                { value: 'free', label: '仅未装备' },
                { value: 'current', label: '未装备 + 当前角色装备' },
                { value: 'equipped', label: '仅已装备' },
              ]"
            />
            <div class="optimizer-candidate-counts">
              <strong>各部位候选</strong>
              <div>
                <span
                  v-for="(slot, index) in SLOTS"
                  :key="slot"
                  :class="{ 'error-message': !pools[index]?.length }"
                  >{{ slotNames[slot] }} <b>{{ pools[index]?.length ?? 0 }}</b></span
                >
              </div>
              <p class="field-note">按主词条和库存范围统计，不代表存在完整达标组合。</p>
            </div>
          </fieldset>
        </div>
        <div class="optimizer-step-actions">
          <button type="button" class="secondary" :disabled="step === 0" @click="step--">
            上一步</button
          ><button type="button" class="secondary" :disabled="step === 1" @click="next">
            下一步
          </button>
        </div>
      </div>
    </div>
  </form>
</template>
