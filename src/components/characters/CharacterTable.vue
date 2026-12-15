<script setup lang="ts">
import { computed } from 'vue'
import {
  functionalUpdate,
  getCoreRowModel,
  useVueTable,
  type ColumnDef,
  type SortingState,
} from '@tanstack/vue-table'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ArrowDown, Calculator, Heart } from 'lucide-vue-next'
import { hasCharacterStats } from '@gdt/game-data/stats'
import { characterGrowth } from '../../data/character-growth'
import {
  elementIcon,
  maxLevel,
  type CharacterSort,
  type CharacterView,
} from '../../data/characters'
import { gameName, weaponInfo } from '../../data/game'
import { locale, t } from '../../i18n'
import GameIcon from '../GameIcon.vue'
import TalentChips from './TalentChips.vue'

const props = defineProps<{ characters: CharacterView[]; friendship: boolean }>()
defineEmits<{ open: [key: string]; optimize: [character: CharacterView] }>()
const sort = defineModel<CharacterSort>('sort', { required: true })
const ascending = defineModel<boolean>('ascending', { required: true })

const compact = computed(
  () => new Intl.NumberFormat(locale.value, { notation: 'compact', maximumFractionDigits: 1 }),
)
function progress(exp: number | null, need: number | null | undefined) {
  if (need === null) return { text: t('maxShort'), title: t('max'), percent: 100 }
  if (!need || exp === null) return null
  return {
    text: `${compact.value.format(exp)}/${compact.value.format(need)}`,
    title: `${exp.toLocaleString(locale.value)}/${need.toLocaleString(locale.value)}`,
    percent: Math.min(100, (exp / need) * 100),
  }
}
const rows = computed(() =>
  props.characters.map((c) => ({
    c,
    level: progress(
      c.exp,
      c.level >= maxLevel(c.ascension) ? null : characterGrowth.value?.characterExp[c.level - 1],
    ),
    friendship:
      c.friendship === null
        ? null
        : progress(
            c.friendshipExp,
            c.friendship === 10 ? null : characterGrowth.value?.friendshipExp?.[c.friendship - 1],
          ),
    sets: c.sets.filter((s) => s.count >= 2),
    tier: [180, 200, 220, 240, 260, 300].filter((bound) => c.cv >= bound).length,
  })),
)
type CharacterRow = (typeof rows.value)[number]
const sortable = [
  'name',
  'level',
  'constellation',
  'friendship',
  'talents',
  'cv',
] as const satisfies readonly CharacterSort[]
const columns = computed<ColumnDef<CharacterRow>[]>(() => [
  { id: 'name', header: t('name'), accessorFn: (row) => row.c.name, sortDescFirst: false },
  { id: 'level', header: t('level'), accessorFn: (row) => row.c.level },
  { id: 'exp', header: t('exp') },
  {
    id: 'constellation',
    header: locale.value === 'en' ? 'C' : t('constellation'),
    accessorFn: (row) => row.c.constellation,
  },
  { id: 'friendship', header: t('friendship'), accessorFn: (row) => row.c.friendship },
  { id: 'talents', header: t('talents'), accessorFn: (row) => row.c.talent },
  { id: 'weapon', header: t('weaponType') },
  { id: 'sets', header: t('setColumn') },
  { id: 'crit', header: t('crit') },
  { id: 'cv', header: 'CV', accessorFn: (row) => row.c.cv },
  { id: 'action', header: t('optimize') },
])
const sorting = computed<SortingState>(() =>
  sortable.some((key) => key === sort.value) ? [{ id: sort.value, desc: !ascending.value }] : [],
)

// 页面先对全部角色排序、分页，表格只展示当前页，与卡片视图共用同一份状态。
const table = useVueTable({
  data: rows,
  get columns() {
    return columns.value
  },
  getRowId: (row) => row.c.key,
  getCoreRowModel: getCoreRowModel(),
  manualSorting: true,
  manualPagination: true,
  enableMultiSort: false,
  enableSortingRemoval: false,
  sortDescFirst: true,
  state: {
    get sorting() {
      return sorting.value
    },
    get columnVisibility() {
      return { friendship: props.friendship }
    },
  },
  onSortingChange(update) {
    const next = functionalUpdate(update, sorting.value)[0]
    const key = sortable.find((key) => key === next?.id)
    if (!next || !key) return
    ascending.value = !next.desc
    sort.value = key
  },
})
</script>
<template>
  <Table>
    <caption id="roster-caption" class="visually-hidden">
      {{
        t('characters')
      }}
    </caption>
    <TableHeader>
      <TableRow v-for="group in table.getHeaderGroups()" :key="group.id">
        <TableHead
          v-for="{ id, column } in group.headers"
          :key="id"
          scope="col"
          :class="[column.id, { numeric: ['level', 'exp', 'crit', 'cv'].includes(column.id) }]"
          :title="
            column.id === 'crit' ? t('critHint') : column.id === 'cv' ? t('cvHint') : undefined
          "
          :aria-sort="
            column.getIsSorted()
              ? column.getIsSorted() === 'asc'
                ? 'ascending'
                : 'descending'
              : undefined
          "
        >
          <button
            v-if="column.getCanSort()"
            type="button"
            :aria-description="t('sortable')"
            @click="column.toggleSorting()"
          >
            {{ column.columnDef.header }}<ArrowDown :size="13" aria-hidden="true" />
          </button>
          <span v-else-if="column.id === 'action'" class="visually-hidden">{{
            column.columnDef.header
          }}</span>
          <template v-else>{{ column.columnDef.header }}</template>
        </TableHead>
      </TableRow>
    </TableHeader>
    <TableBody>
      <TableRow
        v-for="{
          id,
          original: { c, level, friendship: bond, sets, tier },
          getVisibleCells,
        } in table.getRowModel().rows"
        :key="id"
        @click="$emit('open', c.key)"
      >
        <template v-for="cell in getVisibleCells()" :key="cell.id">
          <TableHead v-if="cell.column.id === 'name'" scope="row">
            <button
              type="button"
              class="identity"
              aria-haspopup="dialog"
              :title="c.name"
              :aria-label="t('detailCharacter', { name: c.name })"
              @click.stop="$emit('open', c.key)"
            >
              <GameIcon
                kind="character"
                :item-key="c.key"
                :rarity="c.rarity ?? undefined"
                :label="c.name"
              />
              <img
                v-if="c.element && elementIcon(c.element)"
                :src="elementIcon(c.element)"
                alt=""
                width="18"
                height="18"
              />
              <span class="truncate">{{ c.name }}</span>
            </button>
          </TableHead>
          <TableCell v-else-if="cell.column.id === 'level'" class="numeric" :title="level?.title">
            <span :class="{ low: c.level < 90 }">{{ c.level }}</span
            ><span class="muted">/{{ maxLevel(c.ascension) }}</span>
            <span v-if="level" class="bar"><span :style="{ width: `${level.percent}%` }" /></span>
          </TableCell>
          <TableCell
            v-else-if="cell.column.id === 'exp'"
            class="numeric muted"
            :title="level?.title"
            >{{ level?.text ?? '—' }}</TableCell
          >
          <TableCell v-else-if="cell.column.id === 'constellation'" class="constellation">{{
            c.constellation
          }}</TableCell>
          <TableCell v-else-if="cell.column.id === 'friendship'" :title="bond?.title">
            <span v-if="c.friendship !== null" class="inline"
              ><Heart :size="14" fill="currentColor" aria-hidden="true" />{{ c.friendship
              }}<small class="muted truncate">{{ bond?.text }}</small></span
            ><span v-else class="muted">—</span>
            <span v-if="bond" class="bar pink"
              ><span :style="{ width: `${bond.percent}%` }"
            /></span>
          </TableCell>
          <TableCell v-else-if="cell.column.id === 'talents'"
            ><TalentChips :talent="c.talent"
          /></TableCell>
          <TableCell v-else-if="cell.column.id === 'weapon'">
            <span v-if="c.weapon" class="inline" :title="gameName('weapons', c.weapon.key)">
              <GameIcon
                kind="weapon"
                :item-key="c.weapon.key"
                :rarity="weaponInfo(c.weapon.key)?.rarity"
                :label="gameName('weapons', c.weapon.key)"
              />R{{ c.weapon.refinement }}
              <span
                ><span :class="{ low: c.weapon.level < 90 }">{{ c.weapon.level }}</span
                ><span class="muted">/{{ maxLevel(c.weapon.ascension) }}</span></span
              > </span
            ><span v-else class="muted">—</span>
          </TableCell>
          <TableCell v-else-if="cell.column.id === 'sets'" class="sets">
            <span v-if="sets.length" class="inline"
              ><span
                v-for="set in sets"
                :key="set.key"
                class="inline"
                :title="gameName('sets', set.key)"
                ><GameIcon
                  kind="artifact"
                  :item-key="set.key"
                  :rarity="set.rarity"
                  :label="gameName('sets', set.key)"
                />{{ set.count }}</span
              ></span
            ><span v-else class="muted">—</span>
          </TableCell>
          <TableCell v-else-if="cell.column.id === 'crit'" class="numeric double-crit">
            {{ c.artifacts.length ? `${c.critRate ?? '—'} / ${c.critDmg ?? '—'}` : '—' }}
          </TableCell>
          <TableCell v-else-if="cell.column.id === 'cv'" class="numeric muted" :data-tier="tier">
            {{ c.artifacts.length ? c.cv.toFixed(1) : '—' }}
          </TableCell>
          <TableCell v-else-if="cell.column.id === 'action'" @click.stop>
            <button
              type="button"
              class="icon-button"
              :title="t('optimize')"
              :disabled="!hasCharacterStats(c.key)"
              :aria-label="t('optimizeCharacter', { name: c.name })"
              @click="$emit('optimize', c)"
            >
              <Calculator :size="17" aria-hidden="true" />
            </button>
          </TableCell>
        </template>
      </TableRow>
    </TableBody>
  </Table>
</template>
<style scoped>
table {
  inline-size: 100%;
  min-inline-size: 1160px;
  font-size: 16px;
  border-collapse: separate;
  border-spacing: 0;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  text-align: start;
}
th,
td {
  text-align: start;
  padding: 7px 9px;
  font-size: inherit;
  border-block-start: 0;
  border-block-end: 1px solid color-mix(in srgb, var(--line) 60%, transparent);
  font-weight: 400;
}
.numeric {
  text-align: end;
}
thead {
  position: sticky;
  inset-block-start: 0;
  z-index: 2;
  color: var(--secondary);
}
thead th {
  color: inherit;
  background: var(--base);
  font-size: 18px;
  font-weight: 600;
}
th:first-child {
  position: sticky;
  inset-inline-start: 0;
  z-index: 1;
  box-shadow: inset -1px 0 var(--line);
  padding-inline-start: 16px;
}
tbody th {
  color: inherit;
  background: var(--surface);
}
tbody tr {
  cursor: pointer;
}
tbody tr:hover,
tbody tr:hover th {
  background: var(--sunken);
}
th:has(button) {
  padding: 0;
}
th button {
  color: inherit;
  text-align: inherit;
  padding: 7px 9px;
  background: transparent;
  inline-size: 100%;
  outline-offset: -2px;
}
thead button {
  min-block-size: 46px;
}
thead .name button {
  padding-inline-start: 0;
}
thead button:hover,
th[aria-sort] {
  color: var(--accent);
}
thead svg {
  display: none;
}
th[aria-sort] svg {
  display: inline-block;
  margin-inline-start: 3px;
}
th[aria-sort='ascending'] svg {
  transform: rotate(180deg);
}
.name {
  width: 15%;
}
.level {
  width: 7%;
}
.exp {
  width: 9%;
}
.constellation {
  width: 6%;
  min-width: 78px;
  text-align: center;
}
.friendship {
  width: 13%;
}
.talents {
  width: 11%;
}
.weapon {
  width: 11%;
}
.sets {
  width: 9%;
  text-align: center;
}
.sets > .inline {
  justify-content: center;
}
.crit {
  width: 9%;
}
.cv {
  width: 6%;
}
.action {
  width: 54px;
}
.identity,
.inline {
  display: flex;
  align-items: center;
  gap: 6px;
}
.identity {
  gap: 10px;
  font-weight: 500;
  padding-inline-start: 0;
  max-inline-size: 245px;
}
.truncate {
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
}
.game-icon {
  inline-size: 31px;
  block-size: 31px;
  border-radius: 7px;
  flex: none;
}
.identity .game-icon {
  inline-size: 40px;
  block-size: 40px;
}
.low {
  color: var(--warning);
}
.bar {
  display: block;
  height: 3px;
  border-radius: 3px;
  margin-top: 4px;
  background: var(--sunken);
}
.bar span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--accent);
}
.pink span {
  background: #db2777;
}
.inline svg {
  color: #db2777;
}
.inline small {
  margin-inline-start: auto;
  font-size: inherit;
}
.double-crit {
  color: var(--secondary);
}
[data-tier='1'] {
  color: light-dark(#2563eb, #93c5fd);
}
[data-tier='2'] {
  color: light-dark(#7e22ce, #c4b5fd);
}
[data-tier='3'] {
  color: light-dark(#c2410c, #fdba74);
}
[data-tier='4'] {
  color: light-dark(#a16207, #fde047);
}
[data-tier='5'] {
  color: light-dark(#0e7490, #67e8f9);
}
[data-tier='6'] {
  color: light-dark(#be123c, #fda4af);
  font-weight: 700;
}
@container (width < 640px) {
  .identity {
    max-inline-size: 137px;
    gap: 6px;
  }
  .identity img {
    display: none;
  }
  .name {
    width: 154px;
  }
  th:first-child {
    padding-inline-start: 9px;
  }
}
</style>
