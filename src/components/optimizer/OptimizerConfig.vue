<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { hasCharacterStats, hasWeaponStats } from '@gdt/game-data/stats'
import { Plus, X, Play, RotateCcw } from 'lucide-vue-next'
import { filterPool, validateConfigStep } from '../../domain/solver'
import { METRICS, SLOTS, type Inventory, type SearchConfig } from '../../domain/types'
import {
  characterInfo,
  weaponInfo,
  gameName,
  mainOptions,
  metricNames,
  slotNames,
  statName,
} from '../../data/game'
import UiSelect from '../ui/UiSelect.vue'

const props = defineProps<{
  config: SearchConfig
  inventory: Inventory
  snapshotName: string
  running: boolean
}>()
const emit = defineEmits<{ run: []; reset: [] }>()
const step = ref(0)
const error = ref('')
const failedStep = ref<number>()
const editor = ref<HTMLElement>()
const summaryOpen = ref(window.matchMedia('(min-width: 901px)').matches)
const steps = ['角色与武器', '圣遗物条件', '属性目标', '库存范围', '搜索设置']
const weapons = computed(() =>
  props.inventory.weapons.filter(
    (w) =>
      hasWeaponStats(w.key) &&
      weaponInfo(w.key)?.type === characterInfo(props.config.characterKey)?.weapon,
  ),
)
const sets = computed(() =>
  [...new Set(props.inventory.artifacts.map((a) => a.setKey))].sort((a, b) =>
    gameName('sets', a).localeCompare(gameName('sets', b), 'zh-CN'),
  ),
)
const pools = computed(() => filterPool(props.inventory, props.config))
const summaries = computed(() => [
  `${gameName('characters', props.config.characterKey) || '未选择角色'} / ${props.config.weaponId ? gameName('weapons', weapons.value.find((w) => w.id === props.config.weaponId)?.key ?? '') : '不装备武器'}`,
  `${props.config.setMode === 'any' ? '不限套装' : [props.config.setA, ...(props.config.setMode === 'twoTwo' ? [props.config.setB] : [])].map((s) => (s ? gameName('sets', s) : '未选择套装')).join(' + ')}；沙 / 杯 / 冠已选 ${['sands', 'goblet', 'circlet'].map((s) => props.config.mains[s as keyof SearchConfig['mains']].length || '不限').join(' / ')}`,
  props.config.targets
    .map((t) => `${metricNames[t.key]} ${t.min ?? '不限'} 至 ${t.max ?? '不限'}`)
    .join('；') || '不限属性',
  `${props.config.rarities.join(' / ')} 星；等级 ${props.config.minLevel} 至 ${props.config.maxLevel}`,
  `${props.config.count} 套 / ${props.config.seconds} 秒 / ${props.config.sortBy === 'expectation' ? '攻击 × 双暴期望' : metricNames[props.config.sortBy]}`,
])

async function showError(index: number, cause: unknown) {
  step.value = index
  failedStep.value = index
  error.value = cause instanceof Error ? cause.message : String(cause)
  await nextTick()
  editor.value
    ?.querySelector<HTMLElement>(
      `[data-step="${index}"] button[role="combobox"], [data-step="${index}"] input:not([type="hidden"])`,
    )
    ?.focus()
}
async function next() {
  try {
    validateConfigStep(props.inventory, props.config, step.value)
    error.value = ''
    failedStep.value = undefined
    step.value = Math.min(4, step.value + 1)
  } catch (cause) {
    await showError(step.value, cause)
  }
}
async function submit() {
  for (let index = 0; index < steps.length; index++) {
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
function reset() {
  emit('reset')
  error.value = ''
  failedStep.value = undefined
  step.value = 0
}
</script>

<template>
  <form class="optimizer-config" novalidate @submit.prevent="submit">
    <nav class="optimizer-steps" aria-label="配装配置步骤">
      <button
        v-for="(title, index) in steps"
        :key="title"
        type="button"
        :aria-current="step === index ? 'step' : undefined"
        :class="{ active: step === index, invalid: failedStep === index }"
        @click="step = index"
      >
        {{ index + 1 }} {{ title }}
      </button>
      <button type="button" class="text-button" @click="reset"><RotateCcw :size="14" />重置</button>
    </nav>
    <div class="optimizer-config-body">
      <div ref="editor" class="optimizer-editor panel">
        <p v-if="error" class="error-message" role="alert">{{ error }}</p>
        <fieldset v-show="step === 0" class="config-section" data-step="0">
          <legend>角色与武器</legend>
          <label for="character">角色</label>
          <UiSelect
            id="character"
            v-model="config.characterKey"
            :options="[
              { value: '', label: '请选择角色', disabled: true },
              ...inventory.characters.map((c) => ({
                value: c.key,
                label: `${gameName('characters', c.key)} · Lv.${c.level}${hasCharacterStats(c.key) ? '' : '（暂缺数值）'}`,
                disabled: !hasCharacterStats(c.key),
              })),
            ]"
          />
          <label for="weapon">武器</label>
          <UiSelect
            id="weapon"
            v-model="config.weaponId"
            :options="[
              { value: '', label: '不装备武器' },
              ...weapons.map((w) => ({
                value: w.id,
                label: `${gameName('weapons', w.key)} · Lv.${w.level} · 精${w.refinement}${w.location ? ` · ${gameName('characters', w.location)}` : ''}`,
              })),
            ]"
          />
        </fieldset>
        <fieldset v-show="step === 1" class="config-section" data-step="1">
          <legend>套装与主词条</legend>
          <div class="segmented">
            <label
              v-for="item in [
                ['any', '不限套装'],
                ['four', '四件套'],
                ['twoTwo', '2 + 2'],
              ] as const"
              :key="item[0]"
              :class="{ selected: config.setMode === item[0] }"
              ><input v-model="config.setMode" type="radio" name="setMode" :value="item[0]" />{{
                item[1]
              }}</label
            >
          </div>
          <template v-if="config.setMode !== 'any'">
            <label for="set-a">{{
              config.setMode === 'four' ? '目标四件套' : '第一套（两件）'
            }}</label>
            <UiSelect
              id="set-a"
              v-model="config.setA"
              :options="[
                { value: '', label: '选择套装' },
                ...sets.map((s) => ({ value: s, label: gameName('sets', s) })),
              ]"
            />
          </template>
          <template v-if="config.setMode === 'twoTwo'">
            <label for="set-b">第二套（两件）</label>
            <UiSelect
              id="set-b"
              v-model="config.setB"
              :options="[
                { value: '', label: '选择套装' },
                ...sets.map((s) => ({
                  value: s,
                  label: gameName('sets', s),
                  disabled: s === config.setA,
                })),
              ]"
            />
          </template>
          <p class="field-note">散件位置自由组合。主词条可多选，未选择表示不限。</p>
          <fieldset
            v-for="slot in ['sands', 'goblet', 'circlet'] as const"
            :key="slot"
            class="main-stat-group"
          >
            <legend>
              {{ slotNames[slot] }}
              <small>{{
                config.mains[slot].length ? `已选 ${config.mains[slot].length} 项` : '不限'
              }}</small>
            </legend>
            <div class="chips">
              <label
                v-for="key in mainOptions[slot]"
                :key="key"
                class="chip"
                :class="{ checked: config.mains[slot].includes(key) }"
                ><input v-model="config.mains[slot]" type="checkbox" :value="key" />{{
                  statName(key)
                }}</label
              >
            </div>
          </fieldset>
        </fieldset>
        <fieldset v-show="step === 2" class="config-section" data-step="2">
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
        </fieldset>
        <fieldset v-show="step === 3" class="config-section" data-step="3">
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
        </fieldset>
        <fieldset v-show="step === 4" class="config-section" data-step="4">
          <legend>搜索设置</legend>
          <div class="two-fields">
            <div>
              <label for="count">目标方案数</label
              ><input id="count" v-model.number="config.count" type="number" min="1" max="100" />
            </div>
            <div>
              <label for="seconds">最长搜索时间</label
              ><UiSelect
                id="seconds"
                v-model="config.seconds"
                :options="[5, 20, 60, 120].map((n) => ({ value: n, label: `${n} 秒` }))"
              />
            </div>
          </div>
          <label for="search-sort">达标后优先优化</label>
          <div class="sort-fields">
            <UiSelect
              id="search-sort"
              v-model="config.sortBy"
              :options="[
                { value: 'expectation', label: '攻击 × 双暴期望' },
                ...METRICS.map((key) => ({ value: key, label: metricNames[key] })),
              ]"
            /><UiSelect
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
        <div class="optimizer-step-actions">
          <span>{{ step + 1 }} / 5</span
          ><button type="button" class="secondary" :disabled="step === 0" @click="step--">
            上一步</button
          ><button type="button" class="secondary" :disabled="step === 4" @click="next">
            下一步
          </button>
        </div>
      </div>
      <details
        class="optimizer-condition-summary panel"
        :open="summaryOpen"
        @toggle="summaryOpen = ($event.target as HTMLDetailsElement).open"
      >
        <summary>条件摘要</summary>
        <button
          v-for="(summary, index) in summaries"
          :key="index"
          type="button"
          :class="{ invalid: failedStep === index }"
          @click="step = index"
        >
          <strong>{{ steps[index] }}</strong
          ><span>{{ summary }}</span>
        </button>
      </details>
    </div>
    <footer class="optimizer-run-footer">
      <div>
        <span>{{ snapshotName }}</span>
        <div class="pool-summary">
          <small
            v-for="(slot, index) in SLOTS"
            :key="slot"
            :class="{ 'error-message': !pools[index]?.length }"
            >{{ slotNames[slot] }} {{ pools[index]?.length ?? 0 }}</small
          >
        </div>
      </div>
      <button type="submit" class="primary" :disabled="running">
        <Play :size="16" />{{ running ? '正在搜索' : '开始计算' }}
      </button>
    </footer>
  </form>
</template>
