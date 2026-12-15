<script setup lang="ts">
import { SLOTS, type Slot } from '../../domain/types'
import type { ArtifactSetSummary } from '../../data/artifacts'
import { t } from '../../i18n'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table'
import GameIcon from '../GameIcon.vue'
defineProps<{ sets: readonly ArtifactSetSummary[] }>()
defineEmits<{ pick: [key: string, slot?: Slot] }>()
</script>
<template>
  <Table class="relic-sets-table">
    <TableHeader
      ><TableRow
        ><TableHead scope="col">{{ t('artifactSet') }}</TableHead
        ><TableHead scope="col">#</TableHead
        ><TableHead v-for="slot in SLOTS" :key="slot" scope="col">{{ t(slot) }}</TableHead
        ><TableHead scope="col" :title="t('artifactSetScore')">Σ CV</TableHead></TableRow
      ></TableHeader
    >
    <TableBody
      ><TableRow v-for="set in sets" :key="set.key"
        ><TableCell
          ><button type="button" class="relic-set-pick" @click="$emit('pick', set.key)">
            <GameIcon kind="artifact" :item-key="set.key" :rarity="0" />{{ set.name }}
          </button></TableCell
        ><TableCell>{{ set.count }}</TableCell>
        <TableCell v-for="(best, index) in set.best" :key="index"
          ><button
            v-if="best"
            type="button"
            class="relic-set-slot"
            :title="`${t(SLOTS[index]!)} / CV ${best.cv.toFixed(1)}`"
            @click="$emit('pick', set.key, SLOTS[index])"
          >
            <strong>{{ best.cv.toFixed(1) }}</strong><small>{{ set.counts[index] }}</small></button
          ><span v-else class="muted">—</span></TableCell
        ><TableCell>{{ set.score.toFixed(1) }}</TableCell>
      </TableRow></TableBody
    >
  </Table>
</template>
