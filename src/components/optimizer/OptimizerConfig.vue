<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { RotateCcw } from 'lucide-vue-next'
import { filterPool, validateConfigStep } from '../../domain/solver'
import { MAX_TARGETS, SLOTS, type Inventory, type SearchConfig } from '../../domain/types'
import { gameName, mainOptions, slotNames, statName } from '../../data/game'
import UiSelect from '../ui/UiSelect.vue'
import OptimizerEquipment from './OptimizerEquipment.vue'
import OptimizerSetPicker from './OptimizerSetPicker.vue'
import OptimizerTargets from './OptimizerTargets.vue'
import OptimizerPanelComparison from './OptimizerPanelComparison.vue'
import OptimizerNumberField from './OptimizerNumberField.vue'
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
  [...new Set(props.inventory.artifacts.filter((a) => a.rarity >= 4).map((a) => a.setKey))].sort(
    (a, b) => gameName('sets', a).localeCompare(gameName('sets', b), 'zh-CN'),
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
      if (index === 2 && props.config.targets.length > MAX_TARGETS)
        throw new Error('最多同时设置 5 条属性条件，请移除多余条件。')
      if (index === 3 && !props.config.rarities.some((rarity) => rarity === 4 || rarity === 5))
        throw new Error('请至少选择四星或五星圣遗物。')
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
          <fieldset
            class="config-section optimizer-condition-panel optimizer-target-section"
            data-config-group="2"
          >
            <legend>最终面板属性目标</legend>
            <OptimizerTargets :config="config" />
          </fieldset>
          <div class="optimizer-condition-panel optimizer-condition-stack">
            <fieldset class="config-section optimizer-inventory-range" data-config-group="3">
              <legend>圣遗物库存范围</legend>
              <div class="optimizer-inventory-options">
                <div class="rarity-options" aria-label="参与计算的圣遗物星级">
                  <label
                    v-for="rarity in [5, 4]"
                    :key="rarity"
                    class="chip"
                    :class="{ checked: config.rarities.includes(rarity) }"
                    ><input v-model="config.rarities" type="checkbox" :value="rarity" />{{
                      rarity
                    }}
                    ★</label
                  >
                </div>
                <div>
                  <UiSelect
                    id="equipped"
                    aria-label="装备状态"
                    v-model="config.equipped"
                    :options="[
                      { value: 'all', label: '全部圣遗物' },
                      { value: 'free', label: '仅未装备' },
                      { value: 'current', label: '未装备 + 当前角色装备' },
                      { value: 'equipped', label: '仅已装备' },
                    ]"
                  />
                </div>
              </div>
              <div class="optimizer-inventory-fields">
                <div>
                  <label for="min-level">最低等级</label>
                  <OptimizerNumberField
                    id="min-level"
                    :model-value="Number.isFinite(config.minLevel) ? config.minLevel : null"
                    label="最低等级"
                    :max="20"
                    @update:model-value="config.minLevel = $event ?? NaN"
                  />
                </div>
                <div>
                  <label for="max-level">最高等级</label>
                  <OptimizerNumberField
                    id="max-level"
                    :model-value="Number.isFinite(config.maxLevel) ? config.maxLevel : null"
                    label="最高等级"
                    :max="20"
                    @update:model-value="config.maxLevel = $event ?? NaN"
                  />
                </div>
              </div>
              <div
                class="optimizer-candidate-counts"
                aria-label="各部位候选数量"
                title="按主词条和库存范围统计，不代表存在完整达标组合。"
              >
                <strong>候选</strong>
                <span
                  v-for="(slot, index) in SLOTS"
                  :key="slot"
                  :data-slot="slot"
                  :aria-label="`${slotNames[slot]}候选 ${pools[index]?.length ?? 0} 件`"
                  :class="{ empty: !pools[index]?.length }"
                  >{{ ['花', '羽', '沙', '杯', '冠'][index] }}
                  <b>{{ pools[index]?.length ?? 0 }}</b></span
                >
              </div>
            </fieldset>
            <fieldset class="config-section optimizer-reference-panel">
              <legend>面板参考</legend>
              <OptimizerPanelComparison :config="config" :inventory="inventory" />
            </fieldset>
          </div>
        </div>
        <div v-show="step === 0" class="optimizer-step-actions">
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
