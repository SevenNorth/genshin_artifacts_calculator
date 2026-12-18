<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { UserRound, ArrowDownWideNarrow, ArrowUpNarrowWide } from 'lucide-vue-next'
import { hasCharacterStats, hasWeaponStats } from '@gdt/game-data/stats'
import type { Inventory, SearchConfig } from '../../domain/types'
import { ELEMENTS, elementIcon } from '../../data/characters'
import { characterInfo, weaponInfo, gameName } from '../../data/game'
import OptimizerCharacterArt from './OptimizerCharacterArt.vue'
import OptimizerWeaponArt from './OptimizerWeaponArt.vue'
import UiSelect from '../ui/UiSelect.vue'
import { Separator } from '../ui/separator'

const props = defineProps<{
  inventory: Inventory
  config: SearchConfig
  selection?: 'character' | 'weapon'
  characterFilter?: boolean
}>()
const emit = defineEmits<{ selected: [] }>()
const sortIdPrefix = computed(() => (props.selection ? 'optimizer-quick' : 'optimizer'))
const characterElement = ref('')
const characterRarity = ref<number | ''>('')
const characterSort = ref<'level' | 'constellation'>('level')
const characterAscending = ref(false)
const weaponRarity = ref<number | ''>('')
const weaponSort = ref<'level' | 'refinement'>('level')
const weaponAscending = ref(false)
const characterResults = ref<HTMLElement>()
const weaponResults = ref<HTMLElement>()
const selectedCharacter = computed(() =>
  props.inventory.characters.find((c) => c.key === props.config.characterKey),
)
const selectedWeapon = computed(() =>
  props.inventory.weapons.find((w) => w.id === props.config.weaponId),
)
const selectedCharacterName = computed(() =>
  selectedCharacter.value ? gameName('characters', selectedCharacter.value.key) : '未选择角色',
)
const selectedWeaponName = computed(() =>
  selectedWeapon.value
    ? `${gameName('weapons', selectedWeapon.value.key)} · Lv.${selectedWeapon.value.level} · 精${selectedWeapon.value.refinement}`
    : '不装备武器',
)
const characters = computed(() =>
  props.inventory.characters.map((character) => ({
    ...character,
    info: characterInfo(character.key),
  })),
)
const filteredCharacters = computed(() =>
  characters.value
    .filter(
      (character) =>
        (!characterElement.value || character.info?.element === characterElement.value) &&
        (!characterRarity.value || character.info?.rarity === characterRarity.value),
    )
    .toSorted(
      (a, b) =>
        (a[characterSort.value] - b[characterSort.value]) * (characterAscending.value ? 1 : -1),
    ),
)
const weaponType = computed(() => characterInfo(props.config.characterKey)?.weapon)
const weapons = computed(() =>
  props.inventory.weapons
    .map((weapon) => ({
      ...weapon,
      info: weaponInfo(weapon.key),
    }))
    .filter((weapon) => !!weaponType.value && weapon.info?.type === weaponType.value),
)
const filteredWeapons = computed(() =>
  weapons.value
    .filter((weapon) => !weaponRarity.value || weapon.info?.rarity === weaponRarity.value)
    .toSorted(
      (a, b) => (a[weaponSort.value] - b[weaponSort.value]) * (weaponAscending.value ? 1 : -1),
    ),
)
function elementCount(element: string) {
  return characters.value.filter(
    (c) =>
      c.info?.element === element &&
      (!characterRarity.value || c.info?.rarity === characterRarity.value),
  ).length
}
function characterRarityCount(rarity: number) {
  return characters.value.filter(
    (c) =>
      c.info?.rarity === rarity &&
      (!characterElement.value || c.info?.element === characterElement.value),
  ).length
}
watch(
  [characterElement, characterRarity, characterSort, characterAscending],
  () => {
    if (characterResults.value) characterResults.value.scrollTop = 0
  },
  { flush: 'post' },
)
watch(
  [weaponRarity, weaponType, weaponSort, weaponAscending],
  () => {
    if (weaponResults.value) weaponResults.value.scrollTop = 0
  },
  { flush: 'post' },
)
watch(
  () => props.inventory,
  () => {
    characterElement.value = ''
    characterRarity.value = ''
    weaponRarity.value = ''
  },
)
function selectCharacter(key: string) {
  props.config.characterKey = key
  if (props.characterFilter) {
    emit('selected')
    return
  }
  const current = props.inventory.weapons.find((w) => w.id === props.config.weaponId)
  if (current && weaponInfo(current.key)?.type !== characterInfo(key)?.weapon) {
    props.config.weaponId =
      props.inventory.weapons.find(
        (w) =>
          w.location === key &&
          hasWeaponStats(w.key) &&
          weaponInfo(w.key)?.type === characterInfo(key)?.weapon,
      )?.id ?? ''
  }
  emit('selected')
}
function selectWeapon(id: string) {
  props.config.weaponId = id
  emit('selected')
}
function clearCharacterFilters() {
  characterElement.value = ''
  characterRarity.value = ''
}
</script>
<template>
  <div class="optimizer-equipment-columns" :class="{ single: selection }">
    <section v-if="selection !== 'weapon'" class="optimizer-equipment-column" aria-label="选择角色">
      <div class="optimizer-equipment-toolbar">
        <header class="optimizer-equipment-heading">
          <strong>角色</strong>
          <span
            class="optimizer-selected-icon optimizer-equipment-card"
            role="img"
            :aria-label="`当前角色：${selectedCharacterName}`"
            :title="selectedCharacterName"
            ><OptimizerCharacterArt v-if="selectedCharacter" :character="selectedCharacter" /><span
              v-else
              class="optimizer-empty-character-art"
              ><UserRound :size="28" /></span
            ><span>{{ selectedCharacterName }}</span></span
          >
        </header>
        <div
          class="roster-filter-chips optimizer-equipment-filters optimizer-character-filters"
          role="group"
          aria-label="角色筛选"
        >
          <div class="optimizer-equipment-filter-row" role="group" aria-label="元素筛选">
            <button
              v-for="element in ELEMENTS"
              :key="element"
              type="button"
              class="roster-chip"
              :aria-pressed="characterElement === element"
              :aria-label="`筛选${gameName('elements', element.toLowerCase())}角色`"
              :title="gameName('elements', element.toLowerCase())"
              @click="characterElement = characterElement === element ? '' : element"
            >
              <img
                v-if="elementIcon(element)"
                :src="elementIcon(element)"
                alt=""
                width="17"
                height="17"
              /><span>{{ elementCount(element) }}</span>
            </button>
          </div>
          <div class="optimizer-equipment-filter-row" role="group" aria-label="角色星级筛选">
            <button
              v-for="rarity in [5, 4]"
              :key="rarity"
              type="button"
              class="roster-chip"
              :aria-pressed="characterRarity === rarity"
              :aria-label="`筛选${rarity}星角色`"
              @click="characterRarity = characterRarity === rarity ? '' : rarity"
            >
              <span :class="rarity === 5 ? 'five-star-text' : 'four-star-text'">{{ rarity }}★</span
              ><span>{{ characterRarityCount(rarity) }}</span>
            </button>
            <Separator orientation="vertical" class="optimizer-sort-separator" />
            <div class="optimizer-equipment-sort">
              <label :for="`${sortIdPrefix}-character-sort`" class="visually-hidden"
                >角色排序</label
              >
              <UiSelect
                :id="`${sortIdPrefix}-character-sort`"
                v-model="characterSort"
                :options="[
                  { value: 'level', label: '等级' },
                  { value: 'constellation', label: '命座' },
                ]"
              />
              <button
                type="button"
                class="icon-button"
                :aria-label="characterAscending ? '角色改为降序' : '角色改为升序'"
                :title="characterAscending ? '当前升序，点击改为降序' : '当前降序，点击改为升序'"
                @click="characterAscending = !characterAscending"
              >
                <ArrowUpNarrowWide v-if="characterAscending" :size="18" /><ArrowDownWideNarrow
                  v-else
                  :size="18"
                />
              </button>
            </div>
            <button
              v-if="characterElement || characterRarity"
              type="button"
              class="text-button optimizer-clear-character-filters"
              @click="clearCharacterFilters"
            >
              清除角色筛选
            </button>
          </div>
        </div>
      </div>
      <div ref="characterResults" class="optimizer-equipment-results">
        <div class="optimizer-equipment-grid" role="group" aria-label="角色卡片">
          <button
            v-for="character in filteredCharacters"
            :key="character.key"
            type="button"
            class="optimizer-equipment-card"
            :data-character-key="character.key"
            :aria-label="`选择角色 ${gameName('characters', character.key)}`"
            :aria-pressed="config.characterKey === character.key"
            :disabled="!characterFilter && !hasCharacterStats(character.key)"
            :title="
              characterFilter || hasCharacterStats(character.key)
                ? `${gameName('characters', character.key)} / Lv.${character.level} / ${character.constellation} 命`
                : '缺少角色数值，暂不可计算'
            "
            @click="selectCharacter(character.key)"
          >
            <OptimizerCharacterArt :character="character" /><span>{{
              gameName('characters', character.key)
            }}</span>
          </button>
        </div>
        <p v-if="!filteredCharacters.length" class="optimizer-equipment-empty">
          没有符合筛选的角色。
        </p>
      </div>
    </section>
    <section
      v-if="selection !== 'character'"
      class="optimizer-equipment-column"
      aria-label="选择武器"
    >
      <div class="optimizer-equipment-toolbar">
        <header class="optimizer-equipment-heading">
          <strong
            >武器<span v-if="weaponType"> · {{ gameName('weaponTypes', weaponType) }}</span></strong
          >
          <span
            class="optimizer-selected-icon optimizer-equipment-card"
            role="img"
            :aria-label="`当前武器：${selectedWeaponName}`"
            :title="selectedWeaponName"
            ><OptimizerWeaponArt v-if="selectedWeapon" :weapon="selectedWeapon" /><span
              v-else
              class="optimizer-empty-weapon-art"
              aria-hidden="true"
              >∅</span
            ><span>{{
              selectedWeapon ? gameName('weapons', selectedWeapon.key) : '不装备武器'
            }}</span></span
          >
        </header>
        <div
          class="roster-filter-chips optimizer-equipment-filters optimizer-weapon-filters"
          role="group"
          aria-label="武器筛选"
        >
          <div class="optimizer-equipment-filter-row">
            <button
              v-for="rarity in [5, 4, 3]"
              :key="rarity"
              type="button"
              class="roster-chip"
              :aria-pressed="weaponRarity === rarity"
              :aria-label="`筛选${rarity}星武器`"
              @click="weaponRarity = weaponRarity === rarity ? '' : rarity"
            >
              <span :class="{ 'five-star-text': rarity === 5, 'four-star-text': rarity === 4 }"
                >{{ rarity }}★</span
              ><span>{{ weapons.filter((w) => w.info?.rarity === rarity).length }}</span></button
            ><button
              v-if="weaponRarity"
              type="button"
              class="text-button"
              @click="weaponRarity = ''"
            >
              清除武器筛选
            </button>
          </div>
          <div class="optimizer-equipment-sort">
            <label :for="`${sortIdPrefix}-weapon-sort`" class="visually-hidden">武器排序</label>
            <UiSelect
              :id="`${sortIdPrefix}-weapon-sort`"
              v-model="weaponSort"
              :options="[
                { value: 'level', label: '等级' },
                { value: 'refinement', label: '精炼' },
              ]"
            />
            <button
              type="button"
              class="icon-button"
              :aria-label="weaponAscending ? '武器改为降序' : '武器改为升序'"
              :title="weaponAscending ? '当前升序，点击改为降序' : '当前降序，点击改为升序'"
              @click="weaponAscending = !weaponAscending"
            >
              <ArrowUpNarrowWide v-if="weaponAscending" :size="18" /><ArrowDownWideNarrow
                v-else
                :size="18"
              />
            </button>
          </div>
        </div>
      </div>
      <div ref="weaponResults" class="optimizer-equipment-results">
        <div class="optimizer-equipment-grid" role="group" aria-label="武器卡片">
          <button
            type="button"
            class="optimizer-equipment-card optimizer-no-weapon"
            aria-label="不装备武器"
            :aria-pressed="!config.weaponId"
            @click="selectWeapon('')"
          >
            <span class="optimizer-empty-weapon-art" aria-hidden="true">∅</span
            ><span>不装备武器</span>
          </button>
          <button
            v-for="weapon in filteredWeapons"
            :key="weapon.id"
            type="button"
            class="optimizer-equipment-card"
            :data-weapon-id="weapon.id"
            :aria-label="`选择武器 ${gameName('weapons', weapon.key)} · Lv.${weapon.level} · 精${weapon.refinement}${weapon.location ? ` · ${gameName('characters', weapon.location)}` : ' · 未装备'}`"
            :aria-pressed="config.weaponId === weapon.id"
            :disabled="!hasWeaponStats(weapon.key)"
            :title="
              hasWeaponStats(weapon.key)
                ? `${gameName('weapons', weapon.key)} / Lv.${weapon.level} / 精${weapon.refinement} / ${weapon.location ? gameName('characters', weapon.location) : '未装备'}`
                : '缺少武器数值，暂不可计算'
            "
            @click="selectWeapon(weapon.id)"
          >
            <OptimizerWeaponArt :weapon="weapon" /><span>{{
              gameName('weapons', weapon.key)
            }}</span>
          </button>
        </div>
        <p v-if="!weaponType" class="optimizer-equipment-empty">先选择角色，再查看适配武器。</p>
        <p v-else-if="!filteredWeapons.length" class="optimizer-equipment-empty">
          没有符合筛选的武器。
        </p>
      </div>
    </section>
  </div>
</template>
