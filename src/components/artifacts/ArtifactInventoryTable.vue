<script setup lang="ts">
import { computed } from 'vue'
import { ArrowDown, ArrowUp, Lock } from 'lucide-vue-next'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table'
import GameIcon from '../GameIcon.vue'
import { formatArtifactValue, type ArtifactRow, type ArtifactSort } from '../../data/artifacts'
import { itemCellBackground, shortStat } from '../../data/game'
import { t } from '../../i18n'

defineProps<{ rows: readonly ArtifactRow[] }>()
const emit = defineEmits<{ open: [id: string] }>()
const sort = defineModel<ArtifactSort>('sort', { required: true })
const ascending = defineModel<boolean>('ascending', { required: true })
const columns = computed(
  () =>
    [
      { key: 'set', label: t('artifactSet'), sort: 'set' },
      { key: 'level', label: t('artifactLevel'), sort: 'level' },
      { key: 'main', label: t('artifactMain'), sort: null },
      { key: 'substats', label: t('artifactSubstats'), sort: null },
      { key: 'cv', label: 'CV', sort: 'cv' },
      { key: 'rv', label: 'RV', sort: 'rv' },
      { key: 'owner', label: t('artifactOwners'), sort: null },
      { key: 'lock', label: t('weaponLock'), sort: null },
    ] as const,
)
function sortBy(key: ArtifactSort) {
  if (sort.value === key) ascending.value = !ascending.value
  else {
    sort.value = key
    ascending.value = key === 'set'
  }
}
</script>

<template>
  <Table class="relic-table">
    <TableHeader
      ><TableRow
        ><TableHead
          v-for="column in columns"
          :key="column.key"
          scope="col"
          :class="`relic-column-${column.key}`"
          :aria-sort="column.sort === sort ? (ascending ? 'ascending' : 'descending') : undefined"
        >
          <button v-if="column.sort" type="button" @click="sortBy(column.sort)">
            {{ column.label
            }}<template v-if="column.sort === sort"
              ><ArrowUp v-if="ascending" :size="13" /><ArrowDown v-else :size="13"
            /></template></button
          ><span v-else>{{ column.label }}</span>
        </TableHead></TableRow
      ></TableHeader
    >
    <TableBody
      ><TableRow v-for="row in rows" :key="row.id" @click="emit('open', row.id)">
        <TableCell class="relic-column-set"
          ><button
            type="button"
            class="relic-table-identity"
            aria-haspopup="dialog"
            :aria-label="t('artifactOpen', { name: row.name, level: row.artifact.level })"
            @click.stop="emit('open', row.id)"
          >
            <GameIcon
              kind="artifact"
              :item-key="row.artifact.setKey"
              :slot="row.artifact.slotKey"
              :rarity="row.artifact.rarity"
              :style="itemCellBackground(row.artifact.rarity, true)"
            /><span
              ><strong>{{ row.setName }}</strong
              ><small>{{ t(row.artifact.slotKey) }} / {{ row.artifact.rarity }}★</small></span
            >
          </button></TableCell
        >
        <TableCell>+{{ row.artifact.level }}</TableCell>
        <TableCell
          >{{ shortStat(row.artifact.mainStatKey) }}
          {{ formatArtifactValue(row.artifact.mainStatKey, row.mainValue) }}</TableCell
        >
        <TableCell
          ><span v-for="stat in row.artifact.substats" :key="stat.key" class="relic-table-substat"
            >{{ shortStat(stat.key) }} {{ formatArtifactValue(stat.key, stat.value) }}</span
          ></TableCell
        >
        <TableCell class="relic-numeric">{{ row.cv.toFixed(1) }}</TableCell><TableCell
          class="relic-numeric"
          >{{ row.rv }}%</TableCell
        >
        <TableCell>{{ row.ownerName || t('weaponUnequipped') }}</TableCell><TableCell
          ><Lock v-if="row.artifact.lock" :size="14" :aria-label="t('weaponLocked')"
        /></TableCell> </TableRow
    ></TableBody>
  </Table>
</template>
