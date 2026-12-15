<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import {
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  List,
  Search,
  Upload,
} from 'lucide-vue-next'
import { useWorkspace } from '../stores/workspace'
import {
  buildRoster,
  ELEMENTS,
  WEAPON_TYPES,
  emptyFilters,
  filterCharacters,
  sortCharacters,
  elementIcon,
  type CharacterSort,
  type CharacterView,
} from '../data/characters'
import { gameName } from '../data/game'
import { t, type MessageKey } from '../i18n'
import CharacterCard from '../components/characters/CharacterCard.vue'
import CharacterModal from '../components/characters/CharacterModal.vue'
import CharacterTable from '../components/characters/CharacterTable.vue'
import UiEmpty from '../components/ui/UiEmpty.vue'
import UiSelect from '../components/ui/UiSelect.vue'
import { Separator } from '@/components/ui/separator'
import { loadCharacterGrowth } from '../data/character-growth'

defineEmits<{ import: [] }>()
const store = useWorkspace(),
  router = useRouter()
const filters = ref(emptyFilters()),
  sort = ref<CharacterSort>('default'),
  ascending = ref(false),
  view = ref<'grid' | 'list'>('grid'),
  page = ref(1)
const selectedKey = ref('')
const results = ref<HTMLDivElement>()
watch(
  [page, sort, ascending, view, filters, () => store.data.activeId],
  () => {
    if (results.value) results.value.scrollTop = 0
  },
  { deep: true, flush: 'post' },
)
const growthError = ref(false)
async function loadGrowth() {
  growthError.value = false
  try {
    await loadCharacterGrowth()
  } catch {
    growthError.value = true
  }
}
onMounted(loadGrowth)
const roster = computed(() => (store.active ? buildRoster(store.active) : []))
const characters = computed(() =>
  sortCharacters(filterCharacters(roster.value, filters.value), sort.value, ascending.value),
)
const pages = computed(() => Math.max(1, Math.ceil(characters.value.length / 40)))
const visible = computed(() => characters.value.slice((page.value - 1) * 40, page.value * 40))
const selected = computed(() => characters.value.find((c) => c.key === selectedKey.value) ?? null)
const index = computed(() => characters.value.findIndex((c) => c.key === selectedKey.value))
const filtered = computed(() => JSON.stringify(filters.value) !== JSON.stringify(emptyFilters()))
const sorts = computed(
  () =>
    [
      'default',
      'level',
      'constellation',
      'talents',
      'cv',
      'rarity',
      'element',
      'name',
      ...(roster.value.some((c) => c.friendship !== null) ? ['friendship'] : []),
      ...(roster.value.some((c) => c.obtainedAt !== null) ? ['obtained'] : []),
    ] as CharacterSort[],
)
const sortLabel = (key: CharacterSort) => (key === 'cv' ? 'CV' : t(key))
const builds: MessageKey[] = [
  'build',
  'ready',
  'needs',
  'needsLevel',
  'needsWeapon',
  'needsArtifacts',
  'needsSet',
]
const buildValues = ['all', 'ready', 'needs', 'level', 'weapon', 'artifacts', 'set'] as const
const talentOptions: MessageKey[] = ['talents', 'nine', 'crowned', 'below', 'unknownTalents']
const talentValues = ['all', 'nine', 'crowned', 'below', 'unknownTalents'] as const
const sortOptions = computed(() => sorts.value.map((value) => ({ value, label: sortLabel(value) })))
const weaponOptions = computed(() => [
  { value: '', label: t('weaponType') },
  ...WEAPON_TYPES.map((value) => ({ value, label: gameName('weaponTypes', value) })),
])
const buildOptions = computed(() =>
  buildValues.map((value, index) => ({ value, label: t(builds[index]!) })),
)
const talentSelectOptions = computed(() =>
  talentValues.map((value, index) => ({ value, label: t(talentOptions[index]!) })),
)
const elementCounts = computed(() => {
  const list = filterCharacters(roster.value, filters.value, 'element')
  return new Map(ELEMENTS.map((e) => [e, list.filter((c) => c.element === e).length]))
})
const rarityCounts = computed(() => {
  const list = filterCharacters(roster.value, filters.value, 'rarity')
  return new Map([5, 4].map((r) => [r, list.filter((c) => c.rarity === r).length]))
})
watch(
  filters,
  () => {
    page.value = 1
    selectedKey.value = ''
  },
  { deep: true },
)
watch([sort, ascending], () => {
  page.value = 1
})
watch(
  () => store.data.activeId,
  () => {
    selectedKey.value = ''
    page.value = 1
  },
)
function step(delta: number) {
  const next = (index.value + delta + characters.value.length) % characters.value.length
  selectedKey.value = characters.value[next]?.key ?? ''
}
async function optimize(c: CharacterView) {
  store.data.config.characterKey = c.key
  store.data.config.weaponId = c.weapon?.id ?? ''
  selectedKey.value = ''
  try {
    await store.persist()
  } catch {
    return
  }
  await router.push('/optimizer')
}
</script>

<template>
  <section v-if="!roster.length" class="panel">
    <UiEmpty :title="t('noData')"
      ><p class="muted">{{ t('noDataHint') }}</p>
      <button type="button" class="primary" @click="$emit('import')">
        <Upload :size="16" aria-hidden="true" />{{ t('import') }}
      </button></UiEmpty
    >
  </section>
  <div v-else class="roster-page">
    <p v-if="growthError" class="banner warning" role="alert">
      {{ t('detailsError') }}
      <button type="button" class="text-button" @click="loadGrowth">{{ t('retry') }}</button>
    </p>
    <search class="panel roster-toolbar" :aria-label="t('characterFilters')">
      <div class="roster-toolbar-top">
        <div class="search-field roster-search">
          <Search :size="18" aria-hidden="true" /><label
            for="character-search"
            class="visually-hidden"
            >{{ t('searchCharacters') }}</label
          ><input
            id="character-search"
            v-model="filters.query"
            type="search"
            :placeholder="t('search')"
            autocomplete="off"
          />
        </div>
        <label for="character-sort" class="visually-hidden">{{ t('sort') }}</label
        ><UiSelect id="character-sort" v-model="sort" :options="sortOptions" />
        <button
          type="button"
          class="icon-button roster-sort-direction"
          :aria-label="t(ascending ? 'descending' : 'ascending')"
          :title="t(ascending ? 'descending' : 'ascending')"
          @click="ascending = !ascending"
        >
          <ArrowUpNarrowWide v-if="ascending" :size="20" aria-hidden="true" /><ArrowDownWideNarrow
            v-else
            :size="20"
            aria-hidden="true"
          />
        </button>
        <div class="roster-view-toggle" role="group" :aria-label="t('view')">
          <button
            type="button"
            :class="{ active: view === 'grid' }"
            :aria-label="t('grid')"
            :aria-pressed="view === 'grid'"
            @click="view = 'grid'"
          >
            <LayoutGrid :size="18" aria-hidden="true" /></button
          ><button
            type="button"
            :class="{ active: view === 'list' }"
            :aria-label="t('list')"
            :aria-pressed="view === 'list'"
            @click="view = 'list'"
          >
            <List :size="18" aria-hidden="true" />
          </button>
        </div>
      </div>
      <div class="roster-filter-chips" role="group" :aria-label="t('characterFilters')">
        <button
          v-for="e in ELEMENTS"
          :key="e"
          type="button"
          class="roster-chip"
          :aria-pressed="filters.element === e"
          @click="filters.element = filters.element === e ? '' : e"
        >
          <img v-if="elementIcon(e)" :src="elementIcon(e)" alt="" width="17" height="17" />{{
            gameName('elements', e.toLowerCase())
          }}<span>{{ elementCounts.get(e) }}</span>
        </button>
        <Separator orientation="vertical" class="data-[orientation=vertical]:h-[30px]" />
        <button
          v-for="r in [5, 4]"
          :key="r"
          type="button"
          class="roster-chip"
          :aria-pressed="filters.rarity === r"
          @click="filters.rarity = filters.rarity === r ? '' : r"
        >
          <span :class="r === 5 ? 'five-star-text' : 'four-star-text'">{{ r }}★</span
          ><span>{{ rarityCounts.get(r) }}</span>
        </button>
        <Separator orientation="vertical" class="data-[orientation=vertical]:h-[30px]" />
        <label class="roster-chip roster-manekins">
          <input v-model="filters.showManekins" type="checkbox" />
          {{ t('showManekins') }}
        </label>
      </div>
      <div class="roster-toolbar-bottom">
        <label for="character-weapon" class="visually-hidden">{{ t('weaponType') }}</label
        ><UiSelect id="character-weapon" v-model="filters.weaponType" :options="weaponOptions" />
        <label for="character-build" class="visually-hidden">{{ t('build') }}</label
        ><UiSelect id="character-build" v-model="filters.build" :options="buildOptions" />
        <label for="character-talents" class="visually-hidden">{{ t('talents') }}</label
        ><UiSelect
          id="character-talents"
          v-model="filters.talents"
          :options="talentSelectOptions"
        />
        <div v-if="filtered" class="roster-filter-summary">
          <span>{{ t('results', { shown: characters.length, total: roster.length }) }}</span
          ><button type="button" class="text-button" @click="filters = emptyFilters()">
            {{ t('clear') }}
          </button>
        </div>
      </div>
    </search>
    <div
      ref="results"
      class="roster-results"
      :class="{ panel: view === 'list' && visible.length }"
      role="region"
      tabindex="0"
      :aria-label="t('characters')"
    >
      <div v-if="!characters.length" class="panel empty-state">
        <Search :size="30" aria-hidden="true" />
        <h2>{{ t('empty') }}</h2>
        <p>{{ t('emptyHint') }}</p>
      </div>
      <div v-else-if="view === 'grid'" class="roster-grid">
        <CharacterCard
          v-for="c in visible"
          :key="c.key"
          :character="c"
          @open="selectedKey = c.key"
          @optimize="optimize(c)"
        />
      </div>
      <CharacterTable
        v-else
        v-model:sort="sort"
        v-model:ascending="ascending"
        :characters="visible"
        :friendship="sorts.includes('friendship')"
        @open="selectedKey = $event"
        @optimize="optimize"
      />
    </div>
    <div v-if="pages > 1" class="pagination">
      <button
        type="button"
        class="secondary"
        :disabled="page <= 1"
        :aria-label="t('previous')"
        @click="page--"
      >
        <ChevronLeft :size="17" aria-hidden="true" /></button
      ><span>{{ page }} / {{ pages }}</span
      ><button
        type="button"
        class="secondary"
        :disabled="page >= pages"
        :aria-label="t('next')"
        @click="page++"
      >
        <ChevronRight :size="17" aria-hidden="true" />
      </button>
    </div>
    <CharacterModal
      :character="selected"
      :index="index"
      :total="characters.length"
      @close="selectedKey = ''"
      @step="step"
      @optimize="optimize"
    />
  </div>
</template>
