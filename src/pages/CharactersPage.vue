<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import {
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  Calculator,
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  List,
  Search,
  Upload,
} from 'lucide-vue-next'
import { hasCharacterStats } from '@gdt/game-data/stats'
import { useWorkspace } from '../stores/workspace'
import {
  buildRoster,
  ELEMENTS,
  WEAPON_TYPES,
  emptyFilters,
  filterCharacters,
  sortCharacters,
  elementIcon,
  maxLevel,
  TALENTS,
  type CharacterSort,
  type CharacterView,
} from '../data/characters'
import { gameName } from '../data/game'
import { t, type MessageKey } from '../i18n'
import CharacterCard from '../components/characters/CharacterCard.vue'
import CharacterModal from '../components/characters/CharacterModal.vue'
import GameIcon from '../components/GameIcon.vue'
import UiEmpty from '../components/ui/UiEmpty.vue'
import UiSelect from '../components/ui/UiSelect.vue'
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
  <template v-else>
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
      <div class="roster-filter-chips" role="group" :aria-label="t('element')">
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
        <span class="roster-chip-divider" aria-hidden="true"></span>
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
    <div v-if="view === 'grid'" class="roster-grid">
      <CharacterCard
        v-for="c in visible"
        :key="c.key"
        :character="c"
        @open="selectedKey = c.key"
        @optimize="optimize(c)"
      />
    </div>
    <div v-else class="panel roster-table-wrap">
      <table class="roster-table">
        <caption class="visually-hidden">
          {{
            t('characters')
          }}
        </caption>
        <thead>
          <tr>
            <th scope="col">{{ t('name') }}</th>
            <th scope="col">{{ t('level') }}</th>
            <th scope="col">{{ t('constellation') }}</th>
            <th scope="col">{{ t('talents') }}</th>
            <th scope="col">{{ t('equipment') }}</th>
            <th scope="col">CV</th>
            <th scope="col">
              <span class="visually-hidden">{{ t('optimize') }}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="c in visible" :key="c.key">
            <th scope="row">
              <button
                type="button"
                class="roster-table-character"
                aria-haspopup="dialog"
                :aria-label="t('detailCharacter', { name: c.name })"
                @click="selectedKey = c.key"
              >
                <GameIcon kind="character" :item-key="c.key" :rarity="c.rarity ?? undefined" /><img
                  v-if="elementIcon(c.element)"
                  :src="elementIcon(c.element)"
                  alt=""
                  width="18"
                  height="18"
                />{{ c.name }}
              </button>
            </th>
            <td>{{ c.level }}/{{ maxLevel(c.ascension) }}</td>
            <td>C{{ c.constellation }}</td>
            <td>{{ TALENTS.map((key) => c.talent[key] ?? '—').join(' / ') }}</td>
            <td>{{ c.weapon ? gameName('weapons', c.weapon.key) : t('noWeapon') }}</td>
            <td>{{ c.cv.toFixed(1) }}</td>
            <td>
              <button
                type="button"
                class="icon-button"
                :disabled="!hasCharacterStats(c.key)"
                :aria-label="t('optimizeCharacter', { name: c.name })"
                @click="optimize(c)"
              >
                <Calculator :size="18" aria-hidden="true" />
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div v-if="!characters.length" class="panel empty-state">
      <Search :size="30" aria-hidden="true" />
      <h2>{{ t('empty') }}</h2>
      <p>{{ t('emptyHint') }}</p>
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
  </template>
</template>
