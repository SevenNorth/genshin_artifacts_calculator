<script setup lang="ts">
import { computed } from 'vue'
import { ArrowDown, ArrowUp, Lock } from 'lucide-vue-next'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table'
import GameIcon from '../GameIcon.vue'
import { gameName, itemCellBackground } from '../../data/game'
import { weaponLevelCap, type WeaponRow, type WeaponSort } from '../../data/weapons'
import { t } from '../../i18n'

defineProps<{ rows: readonly WeaponRow[] }>()
defineEmits<{ open: [row: WeaponRow] }>()
const sort = defineModel<WeaponSort>('sort', { required: true })
const ascending = defineModel<boolean>('ascending', { required: true })
const columns = computed(
  () =>
    [
      { key: 'name', label: t('name'), sort: 'name' },
      { key: 'quality', label: '★', sort: 'quality' },
      { key: 'type', label: t('weaponTypeColumn'), sort: 'type' },
      { key: 'level', label: t('weaponLevel'), sort: 'level' },
      { key: 'refinement', label: t('weaponRefinement'), sort: 'refinement' },
      { key: 'lock', label: t('weaponLock'), sort: null },
      { key: 'owner', label: t('weaponEquipped'), sort: null },
      { key: 'count', label: '×', sort: 'count' },
    ] as const,
)
function sortBy(key: WeaponSort) {
  if (sort.value === key) ascending.value = !ascending.value
  else {
    sort.value = key
    ascending.value = key === 'name' || key === 'type'
  }
}
</script>

<template>
  <Table class="armory-table">
    <TableHeader
      ><TableRow>
        <TableHead
          v-for="column in columns"
          :key="column.key"
          scope="col"
          :class="`armory-column-${column.key}`"
          :aria-sort="column.sort === sort ? (ascending ? 'ascending' : 'descending') : undefined"
        >
          <button
            v-if="column.sort"
            type="button"
            :title="t('sortable')"
            :aria-label="
              column.sort === 'quality'
                ? t('weaponQuality')
                : column.sort === 'count'
                  ? t('weaponCount')
                  : column.label
            "
            @click="sortBy(column.sort)"
          >
            {{ column.label
            }}<template v-if="column.sort === sort"
              ><ArrowUp v-if="ascending" :size="13" /><ArrowDown v-else :size="13"
            /></template></button
          ><span v-else>{{ column.label }}</span>
        </TableHead>
      </TableRow></TableHeader
    >
    <TableBody>
      <TableRow v-for="row in rows" :key="row.id" @click="$emit('open', row)">
        <TableCell class="armory-column-name">
          <button
            type="button"
            class="armory-table-identity"
            aria-haspopup="dialog"
            :aria-label="t('weaponDetail', { name: row.name })"
            @click.stop="$emit('open', row)"
          >
            <GameIcon
              kind="weapon"
              :item-key="row.key"
              :ascension="row.ascension"
              :rarity="row.rarity ?? 0"
              :style="itemCellBackground(row.rarity, true)"
              :label="row.name"
            />
            <span :title="row.name">{{ row.name }}</span>
          </button>
        </TableCell>
        <TableCell
          ><span :class="`armory-rarity-${row.rarity ?? 'unknown'}`">{{
            row.rarity ? `${row.rarity}★` : t('missing')
          }}</span></TableCell
        >
        <TableCell>{{ row.type ? gameName('weaponTypes', row.type) : t('missing') }}</TableCell>
        <TableCell class="armory-numeric">{{ row.level }}/{{ weaponLevelCap(row) }}</TableCell>
        <TableCell
          class="armory-numeric"
          :class="{ 'armory-max-refinement': row.refinement === 5 }"
          >{{ row.refinement }}</TableCell
        >
        <TableCell><Lock v-if="row.lock" :size="14" :aria-label="t('weaponLocked')" /></TableCell>
        <TableCell
          ><span v-if="row.location" class="armory-table-owner"
            ><GameIcon kind="character" :item-key="row.location" />{{ row.ownerName }}</span
          ><span v-else class="muted">{{ t('weaponUnequipped') }}</span></TableCell
        >
        <TableCell class="armory-numeric"
          ><span v-if="row.count > 1">×{{ row.count }}</span></TableCell
        >
      </TableRow>
    </TableBody>
  </Table>
</template>
