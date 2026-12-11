<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import {
  Search as SearchIcon,
  Upload,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  SlidersHorizontal,
} from 'lucide-vue-next'
import { useWorkspace } from '../stores/workspace'
import {
  gameName,
  characterInfo,
  weaponInfo,
  metricNames,
  formatMetric,
  panel,
  slotNames,
} from '../data/game'
import { hasCharacterStats, hasWeaponStats } from '@gdt/game-data/stats'
import { SLOTS, type Character, type Weapon } from '../domain/types'
import GameIcon from '../components/GameIcon.vue'
import ArtifactCard from '../components/ArtifactCard.vue'
import UiEmpty from '../components/ui/UiEmpty.vue'
const props = defineProps<{ kind: 'characters' | 'weapons' | 'artifacts' }>()
defineEmits<{ import: [] }>()
const store = useWorkspace(),
  router = useRouter()
const query = ref(''),
  rarity = ref(''),
  equipped = ref('all'),
  slot = ref(''),
  minLevel = ref(0),
  sort = ref('level'),
  page = ref(1),
  detail = ref('')
const titles = { characters: '角色', weapons: '武器', artifacts: '圣遗物' }
const inv = computed(() => store.active?.inventory)
const sets = computed(() =>
  [...new Set(inv.value?.artifacts.map((a) => a.setKey))].sort((a, b) =>
    gameName('sets', a).localeCompare(gameName('sets', b), 'zh-CN'),
  ),
)
const set = ref('')
function matches(text: string) {
  return text.toLowerCase().includes(query.value.trim().toLowerCase())
}
const cv = (a: { substats: { key: string; value: number }[] }) =>
  a.substats.reduce(
    (sum, s) => sum + (s.key === 'critRate_' ? s.value * 2 : s.key === 'critDMG_' ? s.value : 0),
    0,
  )
const characters = computed(() =>
  (inv.value?.characters ?? [])
    .filter(
      (c) =>
        matches(gameName('characters', c.key) + c.key) &&
        (!rarity.value || characterInfo(c.key)?.rarity === +rarity.value),
    )
    .toSorted((a, b) => b.level - a.level),
)
const weapons = computed(() =>
  (inv.value?.weapons ?? [])
    .filter(
      (w) =>
        matches(gameName('weapons', w.key) + w.key) &&
        (!rarity.value || weaponInfo(w.key)?.rarity === +rarity.value) &&
        (equipped.value === 'all' || (equipped.value === 'equipped' ? !!w.location : !w.location)),
    )
    .toSorted((a, b) => b.level - a.level),
)
const artifacts = computed(() =>
  (inv.value?.artifacts ?? [])
    .filter(
      (a) =>
        matches(gameName('sets', a.setKey) + a.setKey + gameName('characters', a.location)) &&
        (!rarity.value || a.rarity === +rarity.value) &&
        (!slot.value || a.slotKey === slot.value) &&
        (!set.value || a.setKey === set.value) &&
        a.level >= minLevel.value &&
        (equipped.value === 'all' || (equipped.value === 'equipped' ? !!a.location : !a.location)),
    )
    .toSorted((a, b) =>
      sort.value === 'cv' ? cv(b) - cv(a) : b.level - a.level || b.rarity - a.rarity,
    ),
)
const count = computed(() =>
  props.kind === 'characters'
    ? characters.value.length
    : props.kind === 'weapons'
      ? weapons.value.length
      : artifacts.value.length,
)
const pages = computed(() => Math.max(1, Math.ceil(count.value / 40)))
const start = computed(() => (page.value - 1) * 40)
watch([query, rarity, equipped, slot, minLevel, sort, set], () => {
  page.value = 1
})
watch(
  () => store.data.activeId,
  () => {
    page.value = 1
    detail.value = ''
  },
)
watch(
  () => props.kind,
  () => {
    page.value = 1
    query.value = ''
    rarity.value = ''
    equipped.value = 'all'
    detail.value = ''
  },
)
function choose(c: Character) {
  store.data.config.characterKey = c.key
  store.data.config.weaponId = inv.value?.weapons.find((w) => w.location === c.key)?.id ?? ''
  store.persist().catch(() => {})
  router.push('/optimizer')
}
function chooseWeapon(w: Weapon) {
  store.data.config.weaponId = w.id
  store.persist().catch(() => {})
  router.push('/optimizer')
}
function compatible(w: Weapon) {
  return (
    hasWeaponStats(w.key) &&
    !!store.data.config.characterKey &&
    weaponInfo(w.key)?.type === characterInfo(store.data.config.characterKey)?.weapon
  )
}
function currentPanel(c: Character) {
  try {
    return panel(
      c,
      inv.value?.weapons.find((w) => w.location === c.key) ?? null,
      inv.value?.artifacts.filter((a) => a.location === c.key) ?? [],
    )
  } catch {
    return null
  }
}
</script>
<template>
  <section v-if="!store.active" class="panel">
    <UiEmpty title="暂无数据"
      ><button type="button" class="primary" @click="$emit('import')">
        <Upload :size="16" />导入
      </button></UiEmpty
    >
  </section>
  <template v-else
    ><search class="panel inventory-filters" aria-label="背包筛选">
      <div class="search-field">
        <SearchIcon :size="18" /><label :for="`search-${kind}`" class="visually-hidden"
          >搜索{{ titles[kind] }}</label
        ><input
          :id="`search-${kind}`"
          v-model="query"
          type="search"
          :placeholder="`搜索${titles[kind]}名称…`"
        />
      </div>
      <label class="filter-field"
        >星级<select v-model="rarity">
          <option value="">全部星级</option>
          <option v-for="r in [5, 4, 3, 2, 1]" :key="r" :value="String(r)">{{ r }} 星</option>
        </select></label
      ><label v-if="kind !== 'characters'" class="filter-field"
        >装备状态<select v-model="equipped">
          <option value="all">全部状态</option>
          <option value="free">未装备</option>
          <option value="equipped">已装备</option>
        </select></label
      ><template v-if="kind === 'artifacts'"
        ><label class="filter-field"
          >部位<select v-model="slot">
            <option value="">全部部位</option>
            <option v-for="s in SLOTS" :key="s" :value="s">{{ slotNames[s] }}</option>
          </select></label
        ><label class="filter-field"
          >套装<select v-model="set">
            <option value="">全部套装</option>
            <option v-for="s in sets" :key="s" :value="s">{{ gameName('sets', s) }}</option>
          </select></label
        ><label class="filter-field short"
          >最低等级<input v-model.number="minLevel" type="number" min="0" max="20" /></label
        ><label class="filter-field"
          >排序<select v-model="sort">
            <option value="level">等级优先</option>
            <option value="cv">副词条双暴分优先</option>
          </select></label
        ></template
      >
    </search>
    <div class="list-summary">
      <span
        ><SlidersHorizontal :size="14" />筛选出 {{ count }}
        {{ kind === 'characters' ? '位角色' : kind === 'weapons' ? '把武器' : '件圣遗物' }}</span
      ><span>第 {{ page }} / {{ pages }} 页</span>
    </div>
    <div v-if="kind === 'characters'" class="character-grid">
      <article
        v-for="c in characters.slice(start, start + 40)"
        :key="c.key"
        class="character-card panel"
      >
        <div class="character-card-art" :class="`rarity-${characterInfo(c.key)?.rarity ?? 5}`">
          <GameIcon
            kind="character"
            :item-key="c.key"
            :rarity="characterInfo(c.key)?.rarity"
            :label="gameName('characters', c.key)"
          /><span class="character-constellation">{{ c.constellation }} 命</span>
        </div>
        <div class="character-card-content">
          <small
            >{{
              characterInfo(c.key)?.element
                ? gameName('elements', characterInfo(c.key)!.element!.toLowerCase())
                : '旅行者'
            }}
            · {{ gameName('weaponTypes', characterInfo(c.key)?.weapon.toLowerCase() ?? '') }}</small
          >
          <h2>{{ gameName('characters', c.key) }}</h2>
          <p>
            Lv.{{ c.level }} <span>突破 {{ c.ascension }}</span>
          </p>
          <div class="card-actions">
            <button
              type="button"
              class="secondary"
              :aria-expanded="detail === c.key"
              @click="detail = detail === c.key ? '' : c.key"
            >
              面板</button
            ><button
              type="button"
              class="primary"
              :disabled="!hasCharacterStats(c.key)"
              @click="choose(c)"
            >
              <Sparkles :size="14" />配装
            </button>
          </div>
          <dl v-if="detail === c.key && currentPanel(c)" class="character-stats">
            <template
              v-for="m in ['hp', 'atk', 'def', 'em', 'critRate', 'critDmg', 'er'] as const"
              :key="m"
              ><dt>{{ metricNames[m] }}</dt>
              <dd>{{ formatMetric(m, currentPanel(c)![m]) }}</dd></template
            >
          </dl>
          <p v-else-if="detail === c.key" class="muted">当前数据版本无法计算此角色面板。</p>
        </div>
      </article>
    </div>
    <div v-else-if="kind === 'weapons'" class="weapon-grid">
      <article v-for="w in weapons.slice(start, start + 40)" :key="w.id" class="panel weapon-card">
        <GameIcon
          kind="weapon"
          :item-key="w.key"
          :rarity="weaponInfo(w.key)?.rarity"
          :label="gameName('weapons', w.key)"
        />
        <div>
          <span class="stars">{{ '★'.repeat(weaponInfo(w.key)?.rarity ?? 1) }}</span>
          <h2>{{ gameName('weapons', w.key) }}</h2>
          <p class="muted">Lv.{{ w.level }} · 精炼 {{ w.refinement }}</p>
          <span class="pill">{{ w.location ? gameName('characters', w.location) : '未装备' }}</span>
        </div>
        <button type="button" class="secondary" :disabled="!compatible(w)" @click="chooseWeapon(w)">
          用于配装
        </button>
      </article>
    </div>
    <div v-else class="artifact-grid">
      <ArtifactCard v-for="a in artifacts.slice(start, start + 40)" :key="a.id" :artifact="a" />
    </div>
    <div v-if="!count" class="panel empty-state">
      <SearchIcon :size="30" />
      <h2>没有符合条件的{{ titles[kind] }}</h2>
      <p>试着放宽筛选条件，或切换其他快照。</p>
    </div>
    <div v-if="pages > 1" class="pagination">
      <button type="button" class="secondary" :disabled="page <= 1" @click="page--">
        <ChevronLeft :size="16" />上一页</button
      ><span>{{ page }} / {{ pages }}</span
      ><button type="button" class="secondary" :disabled="page >= pages" @click="page++">
        下一页<ChevronRight :size="16" />
      </button>
    </div>
  </template>
</template>
