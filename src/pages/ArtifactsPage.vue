<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  Backpack,
  ChevronLeft,
  ChevronRight,
  Flower2,
  Feather,
  Hourglass,
  Wine,
  Crown,
  Layers,
  LayoutGrid,
  Rows3,
  Search,
  Upload,
  X,
} from 'lucide-vue-next'
import { useWorkspace } from '../stores/workspace'
import { SLOTS, type Slot } from '../domain/types'
import { gameName } from '../data/game'
import {
  artifactFacetCounts,
  artifactCvRank,
  ARTIFACT_SORTS,
  buildArtifactRows,
  emptyArtifactFilters,
  filterArtifactRows,
  isArtifactPreset,
  sortArtifactRows,
  summarizeArtifactSets,
  toggleArtifactPreset,
  type ArtifactSort,
  type ArtifactView,
} from '../data/artifacts'
import { t } from '../i18n'
import UiEmpty from '../components/ui/UiEmpty.vue'
import UiSelect from '../components/ui/UiSelect.vue'
import { Separator } from '../components/ui/separator'
import ArtifactMoreFilters from '../components/artifacts/ArtifactMoreFilters.vue'
import ArtifactInventoryCard from '../components/artifacts/ArtifactInventoryCard.vue'
import ArtifactInventoryTile from '../components/artifacts/ArtifactInventoryTile.vue'
import ArtifactInventoryTable from '../components/artifacts/ArtifactInventoryTable.vue'
import ArtifactSetsView from '../components/artifacts/ArtifactSetsView.vue'
import ArtifactInventoryModal from '../components/artifacts/ArtifactInventoryModal.vue'
import ArtifactFilterPicker from '../components/artifacts/ArtifactFilterPicker.vue'
import GameIcon from '../components/GameIcon.vue'

defineEmits<{ import: [] }>()
const store = useWorkspace()
const filters = ref(emptyArtifactFilters()),
  sort = ref<ArtifactSort>('cv'),
  ascending = ref(false)
const view = ref<ArtifactView>('cards'),
  page = ref(1),
  moreOpen = ref(false),
  selectedId = ref(''),
  results = ref<HTMLElement>()
const rows = computed(() => buildArtifactRows(store.active?.inventory.artifacts ?? []))
const sorted = computed(() => sortArtifactRows(rows.value, sort.value, ascending.value))
const matched = computed(() => filterArtifactRows(sorted.value, filters.value))
const pages = computed(() => Math.max(1, Math.ceil(matched.value.length / 40)))
const visible = computed(() => matched.value.slice((page.value - 1) * 40, page.value * 40))
const selected = computed(() => rows.value.find((row) => row.id === selectedId.value) ?? null)
const selectedIndex = computed(() => matched.value.findIndex((row) => row.id === selectedId.value))
const rank = computed(() =>
  selected.value ? artifactCvRank(selected.value, rows.value) : undefined,
)
function step(delta: number) {
  const next = (selectedIndex.value + delta + matched.value.length) % matched.value.length
  selectedId.value = matched.value[next]?.id ?? ''
}
const sets = computed(() => summarizeArtifactSets(matched.value))
const setPickerOpen = ref(false),
  ownerPickerOpen = ref(false)
const setCounts = computed(() => artifactFacetCounts(rows.value, filters.value, 'setKeys'))
const ownerCounts = computed(() => artifactFacetCounts(rows.value, filters.value, 'owners'))
const setOptions = computed(() =>
  [...new Set([...rows.value.map((row) => row.artifact.setKey), ...filters.value.setKeys])]
    .map((key) => ({ key, name: gameName('sets', key), count: setCounts.value.get(key) ?? 0 }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
)
const owners = computed(() =>
  [
    ...new Set([
      ...rows.value.map((row) => row.artifact.location).filter(Boolean),
      ...filters.value.owners,
    ]),
  ]
    .map((key) => ({
      key,
      name: gameName('characters', key),
      count: ownerCounts.value.get(key) ?? 0,
    }))
    .sort((a, b) => a.name.localeCompare(b.name)),
)
const slotCounts = computed(() => artifactFacetCounts(rows.value, filters.value, 'slots'))
const rarityCounts = computed(() => artifactFacetCounts(rows.value, filters.value, 'rarities'))
const filtered = computed(
  () => JSON.stringify(filters.value) !== JSON.stringify(emptyArtifactFilters()),
)
const sections = computed(() => {
  const sections = new Map<number, typeof matched.value>()
  for (const row of matched.value) {
    const section = sections.get(row.artifact.rarity)
    if (section) section.push(row)
    else sections.set(row.artifact.rarity, [row])
  }
  return [...sections].sort(([a], [b]) => b - a)
})
const sortLabels = {
  quality: 'artifactQuality',
  level: 'artifactLevel',
  set: 'artifactSet',
} as const
const sortOptions = computed(() =>
  ARTIFACT_SORTS.map((value) => ({
    value,
    label: value === 'cv' || value === 'rv' ? value.toUpperCase() : t(sortLabels[value]),
  })),
)
const slotIcons = {
  flower: Flower2,
  plume: Feather,
  sands: Hourglass,
  goblet: Wine,
  circlet: Crown,
}
const views = [
  { value: 'cards', label: 'artifactCards', icon: LayoutGrid },
  { value: 'bag', label: 'artifactBag', icon: Backpack },
  { value: 'table', label: 'artifactTable', icon: Rows3 },
  { value: 'sets', label: 'artifactSets', icon: Layers },
] as const
const presets = [
  { value: 'zero', label: '+0 5★' },
  { value: 'feedable', label: 'artifactFeedable' },
  { value: 'spare', label: 'artifactSpare' },
  { value: 'max', label: '+20' },
] as const
function toggleSlot(slot: Slot) {
  filters.value.slots = filters.value.slots.includes(slot)
    ? filters.value.slots.filter((value) => value !== slot)
    : [...filters.value.slots, slot]
}
function toggleRarity(rarity: number) {
  filters.value.rarities = filters.value.rarities.includes(rarity)
    ? filters.value.rarities.filter((value) => value !== rarity)
    : [...filters.value.rarities, rarity]
}
function changeSort(value: ArtifactSort) {
  sort.value = value
  ascending.value = value === 'set'
}
function pickSet(key: string, slot?: Slot) {
  filters.value.setKeys = [key]
  if (slot) filters.value.slots = [slot]
  view.value = 'bag'
}
function toggleSet(key: string) {
  filters.value.setKeys = filters.value.setKeys.includes(key)
    ? filters.value.setKeys.filter((value) => value !== key)
    : [...filters.value.setKeys, key]
}
function removeSet(key: string) {
  filters.value.setKeys = filters.value.setKeys.filter((value) => value !== key)
}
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
  [page, filters, view, sort, ascending, () => store.data.activeId],
  () => {
    if (results.value) results.value.scrollTop = 0
  },
  { deep: true, flush: 'post' },
)
watch(
  () => store.data.activeId,
  () => {
    selectedId.value = ''
    moreOpen.value = false
    setPickerOpen.value = false
    ownerPickerOpen.value = false
  },
)
</script>

<template>
  <section v-if="!store.active" class="panel">
    <UiEmpty :title="t('artifactNoData')" :body="t('artifactImportHint')"
      ><button type="button" class="primary" @click="$emit('import')">
        <Upload :size="16" />{{ t('import') }}
      </button></UiEmpty
    >
  </section>
  <div v-else class="relic-page">
    <search class="panel relic-toolbar" :aria-label="t('artifactFilters')">
      <div class="relic-toolbar-top">
        <div class="search-field relic-search">
          <Search :size="18" aria-hidden="true" /><label
            for="artifact-search"
            class="visually-hidden"
            >{{ t('artifactSearch') }}</label
          ><input
            id="artifact-search"
            v-model="filters.query"
            type="search"
            :placeholder="t('artifactSearch')"
            autocomplete="off"
          />
        </div>
        <ArtifactFilterPicker
          v-model="filters.setKeys"
          v-model:open="setPickerOpen"
          kind="artifact"
          :title="t('artifactSet')"
          :options="setOptions"
        />
        <ArtifactFilterPicker
          v-model="filters.owners"
          v-model:open="ownerPickerOpen"
          kind="character"
          :title="t('artifactOwners')"
          :options="owners"
        />
        <label for="artifact-sort" class="visually-hidden">{{ t('sort') }}</label><UiSelect
          id="artifact-sort"
          :model-value="sort"
          :options="sortOptions"
          @update:model-value="changeSort"
        />
        <button
          type="button"
          class="icon-button"
          :aria-label="t(ascending ? 'descending' : 'ascending')"
          @click="ascending = !ascending"
        >
          <ArrowUpNarrowWide v-if="ascending" :size="20" /><ArrowDownWideNarrow v-else :size="20" />
        </button>
        <div class="armory-view-toggle relic-view-toggle" role="group" :aria-label="t('view')">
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
        class="relic-filter-chips"
        :style="{ '--relic-count-width': `${Math.max(3, String(rows.length).length)}ch` }"
      >
        <div role="group" :aria-label="t('artifactSlot')">
          <button
            v-for="slot in SLOTS"
            :key="slot"
            type="button"
            class="roster-chip"
            :aria-label="t(slot)"
            :title="t(slot)"
            :aria-pressed="filters.slots.includes(slot)"
            @click="toggleSlot(slot)"
          >
            <component :is="slotIcons[slot]" :size="16" aria-hidden="true" /><span
              class="relic-facet-count"
              >{{ slotCounts.get(slot) ?? 0 }}</span
            >
          </button>
        </div>
        <Separator orientation="vertical" class="data-[orientation=vertical]:h-[30px]" />
        <div role="group" :aria-label="t('rarity')">
          <button
            v-for="rarity in [5, 4, 3, 2, 1]"
            :key="rarity"
            type="button"
            class="roster-chip"
            :aria-pressed="filters.rarities.includes(rarity)"
            @click="toggleRarity(rarity)"
          >
            <span :class="`armory-rarity-${rarity}`">{{ rarity }}★</span
            ><span class="relic-facet-count">{{ rarityCounts.get(rarity) ?? 0 }}</span>
          </button>
        </div>
      </div>
      <div class="relic-toolbar-bottom">
        <div class="relic-presets" role="group" :aria-label="t('artifactFilters')">
          <button
            v-for="preset in presets"
            :key="preset.value"
            type="button"
            class="roster-chip"
            :aria-pressed="isArtifactPreset(filters, preset.value)"
            @click="filters = toggleArtifactPreset(filters, preset.value)"
          >
            {{
              preset.value === 'spare'
                ? t('artifactSpare')
                : preset.value === 'feedable'
                  ? t('artifactFeedable')
                  : preset.label
            }}
          </button>
        </div>
        <Separator
          v-if="setOptions.length"
          orientation="vertical"
          class="relic-set-divider data-[orientation=vertical]:h-[32px]"
        />
        <div
          v-if="setOptions.length"
          class="relic-set-shortcuts"
          role="group"
          :aria-label="t('artifactQuickSets')"
        >
          <button
            v-for="option in setOptions.slice(0, 8)"
            :key="option.key"
            type="button"
            :title="option.name"
            :aria-label="option.name"
            :aria-pressed="filters.setKeys.includes(option.key)"
            @click="toggleSet(option.key)"
          >
            <GameIcon kind="artifact" :item-key="option.key" :rarity="0" /><span>{{
              option.count
            }}</span>
          </button>
          <button
            v-if="setOptions.length > 8"
            type="button"
            class="text-button"
            :aria-label="t('artifactAllSets')"
            @click="setPickerOpen = true"
          >
            +{{ setOptions.length - 8 }}
          </button>
        </div>
        <div class="relic-toolbar-actions">
          <button
            v-if="filtered"
            type="button"
            class="text-button"
            @click="filters = emptyArtifactFilters()"
          >
            {{ t('clear') }}
          </button>
          <span v-if="filtered" class="relic-result-count">{{
            t('artifactResults', { shown: matched.length, total: rows.length })
          }}</span>
          <ArtifactMoreFilters v-model="filters" v-model:open="moreOpen" />
        </div>
      </div>
      <div
        v-if="filters.setKeys.length"
        class="relic-selected-sets"
        role="group"
        :aria-label="t('artifactSelectedSets')"
      >
        <Separator />
        <div class="relic-selected-set-list">
          <button
            v-for="key in filters.setKeys"
            :key="key"
            type="button"
            class="relic-selected-set"
            :aria-label="t('artifactRemoveSet', { name: gameName('sets', key) })"
            :title="gameName('sets', key)"
            @click="removeSet(key)"
          >
            <span>{{ gameName('sets', key) }}</span><X :size="14" aria-hidden="true" />
          </button>
          <button type="button" class="text-button relic-clear-sets" @click="filters.setKeys = []">
            {{ t('artifactClearSets') }}
          </button>
        </div>
      </div>
    </search>
    <div
      ref="results"
      class="relic-results"
      :class="{ panel: (view === 'table' || view === 'sets') && matched.length }"
      role="region"
      tabindex="0"
      :aria-label="t('artifacts')"
    >
      <UiEmpty
        v-if="!matched.length"
        class="panel"
        :title="t(rows.length ? 'artifactNoMatches' : 'artifactNoData')"
        :body="t(rows.length ? 'emptyHint' : 'artifactImportHint')"
      />
      <div v-else-if="view === 'cards'" class="relic-card-grid">
        <ArtifactInventoryCard
          v-for="row in visible"
          :key="row.id"
          :row="row"
          @open="selectedId = $event"
        />
      </div>
      <div v-else-if="view === 'bag'" class="relic-bag">
        <section v-for="[rarity, pieces] in sections" :key="rarity">
          <h2>
            <span :class="`armory-rarity-${rarity}`">{{ rarity }}★</span
            ><span class="muted">{{ pieces.length }}</span>
          </h2>
          <div class="relic-tile-grid">
            <ArtifactInventoryTile
              v-for="row in pieces"
              :key="row.id"
              :row="row"
              @open="selectedId = $event"
            />
          </div>
        </section>
      </div>
      <ArtifactInventoryTable
        v-else-if="view === 'table'"
        v-model:sort="sort"
        v-model:ascending="ascending"
        :rows="visible"
        @open="selectedId = $event"
      />
      <ArtifactSetsView v-else :sets="sets" @pick="pickSet" />
    </div>
    <nav
      v-if="(view === 'cards' || view === 'table') && pages > 1"
      class="pagination"
      :aria-label="t('artifacts')"
    >
      <button
        type="button"
        class="secondary"
        :aria-label="t('weaponPreviousPage')"
        :disabled="page <= 1"
        @click="page--"
      >
        <ChevronLeft :size="17" /></button
      ><span>{{ page }} / {{ pages }}</span
      ><button
        type="button"
        class="secondary"
        :aria-label="t('weaponNextPage')"
        :disabled="page >= pages"
        @click="page++"
      >
        <ChevronRight :size="17" />
      </button>
    </nav>
    <ArtifactInventoryModal
      :row="selected"
      :rank="rank"
      :index="selectedIndex"
      :total="matched.length"
      @close="selectedId = ''"
      @step="step"
    />
  </div>
</template>
