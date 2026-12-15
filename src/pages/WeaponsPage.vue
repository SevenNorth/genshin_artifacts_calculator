<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  ArrowUp,
  Backpack,
  ChevronLeft,
  ChevronRight,
  Layers,
  List,
  Search,
  Upload,
} from 'lucide-vue-next'
import { useWorkspace } from '../stores/workspace'
import { gameName } from '../data/game'
import {
  buildArmory,
  emptyWeaponFilters,
  filterWeapons,
  groupWeapons,
  sortWeaponGroups,
  sortWeapons,
  weaponFacetCounts,
  WEAPON_SORTS,
  WEAPON_TYPES,
  type RefineInfo,
  type WeaponRow,
  type WeaponSort,
  type WeaponView,
} from '../data/weapons'
import { t, type MessageKey } from '../i18n'
import UiEmpty from '../components/ui/UiEmpty.vue'
import UiSelect from '../components/ui/UiSelect.vue'
import { Separator } from '../components/ui/separator'
import WeaponTile from '../components/weapons/WeaponTile.vue'
import WeaponGroupRow from '../components/weapons/WeaponGroupRow.vue'
import WeaponTable from '../components/weapons/WeaponTable.vue'
import WeaponModal from '../components/weapons/WeaponModal.vue'

defineEmits<{ import: [] }>()
const store = useWorkspace()
const filters = ref(emptyWeaponFilters()),
  sort = ref<WeaponSort>('quality'),
  ascending = ref(false)
const view = ref<WeaponView>('bag'),
  page = ref(1),
  results = ref<HTMLElement>()
const selectedKey = ref(''),
  selectedId = ref('')
const armory = computed(() =>
  store.active ? buildArmory(store.active) : { rows: [], refine: new Map<string, RefineInfo>() },
)
const matched = computed(() => filterWeapons(armory.value.rows, filters.value, armory.value.refine))
const sorted = computed(() => sortWeapons(matched.value, sort.value, ascending.value))
const groups = computed(() =>
  sortWeaponGroups(groupWeapons(matched.value, armory.value.refine), sort.value, ascending.value),
)
const pages = computed(() => Math.max(1, Math.ceil(sorted.value.length / 40)))
const visible = computed(() => sorted.value.slice((page.value - 1) * 40, page.value * 40))
const sections = computed(() => {
  const sections = new Map<number, WeaponRow[]>()
  for (const row of sorted.value) {
    const rarity = row.rarity ?? 0
    const section = sections.get(rarity)
    if (section) section.push(row)
    else sections.set(rarity, [row])
  }
  return [...sections].sort(
    ([a], [b]) => (sort.value === 'quality' && ascending.value ? 1 : -1) * (a - b),
  )
})
const typeCounts = computed(() =>
  weaponFacetCounts(armory.value.rows, filters.value, armory.value.refine, 'type'),
)
const rarityCounts = computed(() =>
  weaponFacetCounts(armory.value.rows, filters.value, armory.value.refine, 'rarity'),
)
const filtered = computed(
  () => JSON.stringify(filters.value) !== JSON.stringify(emptyWeaponFilters()),
)
const matchedCopies = computed(() => matched.value.reduce((sum, row) => sum + row.count, 0))
const selectedGroup = computed(
  () =>
    groupWeapons(
      armory.value.rows.filter((row) => row.key === selectedKey.value),
      armory.value.refine,
    )[0] ?? null,
)
const sortLabels: Record<WeaponSort, MessageKey> = {
  quality: 'weaponQuality',
  level: 'weaponLevel',
  refinement: 'weaponRefinement',
  count: 'weaponCount',
  name: 'name',
  type: 'weaponTypeColumn',
}
const sortOptions = computed(() =>
  WEAPON_SORTS.map((value) => ({ value, label: t(sortLabels[value]) })),
)
const statusOptions = computed(() => [
  { value: 'all', label: t('weaponStatus') },
  { value: 'equipped', label: t('weaponEquipped') },
  { value: 'unequipped', label: t('weaponUnequipped') },
])
const lockOptions = computed(() => [
  { value: 'all', label: t('weaponLock') },
  { value: 'locked', label: t('weaponLocked') },
  { value: 'unlocked', label: t('weaponUnlocked') },
])
const levelOptions = computed(() => [
  { value: 'all', label: t('weaponLevel') },
  { value: 'max', label: t('weaponMaxLevel') },
  { value: 'levelled', label: t('weaponLevelled') },
  { value: 'base', label: 'Lv. 1' },
])
const views = [
  { value: 'bag', label: 'weaponBag', icon: Backpack },
  { value: 'weapon', label: 'weaponGrouped', icon: Layers },
  { value: 'list', label: 'weaponList', icon: List },
] as const
watch(
  [filters, sort, ascending, () => store.data.activeId],
  () => {
    page.value = 1
  },
  { deep: true },
)
watch(pages, (count) => {
  page.value = Math.min(page.value, count)
})
watch(
  [page, sort, ascending, view, filters, () => store.data.activeId],
  () => {
    if (results.value) results.value.scrollTop = 0
  },
  { deep: true, flush: 'post' },
)
watch(
  () => store.data.activeId,
  () => {
    selectedKey.value = ''
    selectedId.value = ''
  },
)
function open(row: WeaponRow) {
  selectedKey.value = row.key
  selectedId.value = row.id
}
function onCloseDetails() {
  selectedKey.value = ''
}
function onSelectCopy(id: string) {
  selectedId.value = id
}
function openCopy(id: string) {
  const row = armory.value.rows.find((row) => row.instances.some((weapon) => weapon.id === id))
  if (row) open(row)
}
function changeSort(value: WeaponSort) {
  sort.value = value
  ascending.value = value === 'name' || value === 'type'
}
</script>

<template>
  <section v-if="!store.active" class="panel">
    <UiEmpty :title="t('weaponNoData')" :body="t('weaponImportHint')"
      ><button type="button" class="primary" @click="$emit('import')">
        <Upload :size="16" />{{ t('import') }}
      </button></UiEmpty
    >
  </section>
  <div v-else class="armory-page">
    <search class="panel armory-toolbar" :aria-label="t('weaponFilters')">
      <div class="armory-toolbar-top">
        <div class="search-field armory-search">
          <Search :size="18" aria-hidden="true" /><label
            for="weapon-search"
            class="visually-hidden"
            >{{ t('searchWeapons') }}</label
          ><input
            id="weapon-search"
            v-model="filters.query"
            type="search"
            :placeholder="t('searchWeapons')"
            autocomplete="off"
          />
        </div>
        <label for="weapon-sort" class="visually-hidden">{{ t('sort') }}</label><UiSelect
          id="weapon-sort"
          :model-value="sort"
          :options="sortOptions"
          @update:model-value="changeSort"
        />
        <button
          type="button"
          class="icon-button"
          :aria-label="t(ascending ? 'descending' : 'ascending')"
          :title="t(ascending ? 'descending' : 'ascending')"
          @click="ascending = !ascending"
        >
          <ArrowUpNarrowWide v-if="ascending" :size="20" /><ArrowDownWideNarrow v-else :size="20" />
        </button>
        <div class="armory-view-toggle" role="group" :aria-label="t('view')">
          <button
            v-for="option in views"
            :key="option.value"
            type="button"
            :aria-label="t(option.label)"
            :title="t(option.label)"
            :aria-pressed="view === option.value"
            @click="view = option.value"
          >
            <component :is="option.icon" :size="18" aria-hidden="true" />
          </button>
        </div>
      </div>
      <div
        class="armory-filter-chips"
        role="group"
        :aria-label="t('weaponFilters')"
        :style="{
          '--weapon-count-width': `${Math.max(3, String(store.active.inventory.weapons.length).length)}ch`,
        }"
      >
        <button
          v-for="type in WEAPON_TYPES"
          :key="type"
          type="button"
          class="roster-chip armory-type-chip"
          :aria-pressed="filters.type === type"
          @click="filters.type = filters.type === type ? '' : type"
        >
          {{ gameName('weaponTypes', type)
          }}<span class="armory-filter-count">{{ typeCounts.get(type) ?? 0 }}</span>
        </button>
        <Separator orientation="vertical" class="data-[orientation=vertical]:h-[30px]" />
        <button
          v-for="rarity in [5, 4, 3, 2, 1]"
          :key="rarity"
          type="button"
          class="roster-chip"
          :aria-pressed="filters.rarity === rarity"
          @click="filters.rarity = filters.rarity === rarity ? '' : rarity"
        >
          <span :class="`armory-rarity-${rarity}`">{{ rarity }}★</span
          ><span class="armory-filter-count">{{ rarityCounts.get(rarity) ?? 0 }}</span>
        </button>
        <Separator orientation="vertical" class="data-[orientation=vertical]:h-[30px]" />
        <button
          type="button"
          class="roster-chip"
          :aria-pressed="filters.refinable"
          :title="t('weaponRefineHint')"
          @click="filters.refinable = !filters.refinable"
        >
          <ArrowUp :size="14" />{{ t('weaponRefinable') }}
        </button>
      </div>
      <div class="armory-toolbar-bottom">
        <label for="weapon-status" class="visually-hidden">{{ t('weaponStatus') }}</label><UiSelect
          id="weapon-status"
          v-model="filters.status"
          :options="statusOptions"
        />
        <label for="weapon-lock" class="visually-hidden">{{ t('weaponLock') }}</label><UiSelect
          id="weapon-lock"
          v-model="filters.lock"
          :options="lockOptions"
        />
        <label for="weapon-level" class="visually-hidden">{{ t('weaponLevel') }}</label><UiSelect
          id="weapon-level"
          v-model="filters.level"
          :options="levelOptions"
        />
        <div v-if="filtered" class="armory-filter-summary">
          <span>{{
            t('weaponResults', {
              shown: matchedCopies,
              total: store.active.inventory.weapons.length,
            })
          }}</span><button
            type="button"
            class="text-button"
            @click="filters = emptyWeaponFilters()"
          >
            {{ t('clear') }}
          </button>
        </div>
      </div>
    </search>
    <div
      ref="results"
      class="armory-results"
      :class="{ panel: view === 'list' && matched.length }"
      role="region"
      tabindex="0"
      :aria-label="t('weapons')"
    >
      <UiEmpty
        v-if="!matched.length"
        class="panel"
        :title="t(armory.rows.length ? 'weaponNoMatches' : 'weaponNoData')"
        :body="t(armory.rows.length ? 'emptyHint' : 'weaponImportHint')"
        ><button
          v-if="filtered"
          type="button"
          class="secondary"
          @click="filters = emptyWeaponFilters()"
        >
          {{ t('clear') }}
        </button></UiEmpty
      >
      <div v-else-if="view === 'bag'" class="armory-bag">
        <section
          v-for="[rarity, rows] in sections"
          :key="rarity"
          class="armory-rarity-section"
          :aria-label="rarity ? `${rarity}★` : t('missing')"
        >
          <h2>
            <span :class="`armory-rarity-${rarity}`">{{
              rarity ? `${rarity}★` : t('missing')
            }}</span
            ><span class="armory-section-count">{{
              rows.reduce((count, row) => count + row.count, 0)
            }}</span>
          </h2>
          <div class="armory-tile-grid">
            <WeaponTile
              v-for="row in rows"
              :key="row.id"
              :row="row"
              :selected="row.id === selectedId"
              @open="open(row)"
            />
          </div>
        </section>
      </div>
      <div v-else-if="view === 'weapon'" class="armory-groups">
        <WeaponGroupRow v-for="group in groups" :key="group.key" :group="group" @open="openCopy" />
      </div>
      <WeaponTable
        v-else
        v-model:sort="sort"
        v-model:ascending="ascending"
        :rows="visible"
        @open="open"
      />
    </div>
    <nav v-if="view === 'list' && pages > 1" class="pagination" :aria-label="t('weapons')">
      <button
        type="button"
        class="secondary"
        :disabled="page <= 1"
        :aria-label="t('weaponPreviousPage')"
        @click="page--"
      >
        <ChevronLeft :size="17" /></button
      ><span>{{ page }} / {{ pages }}</span
      ><button
        type="button"
        class="secondary"
        :disabled="page >= pages"
        :aria-label="t('weaponNextPage')"
        @click="page++"
      >
        <ChevronRight :size="17" />
      </button>
    </nav>
    <WeaponModal
      :group="selectedGroup"
      :selected-id="selectedId"
      @close="onCloseDetails"
      @select="onSelectCopy"
    />
  </div>
</template>
