<script setup lang="ts">
import { computed } from 'vue'
import { Lock } from 'lucide-vue-next'
import type { ArtifactRow } from '../../data/artifacts'
import { formatArtifactValue } from '../../data/artifacts'
import { inferArtifactRolls } from '../../data/artifact-rolls'
import { icon, itemBackground, shortStat } from '../../data/game'
import { t } from '../../i18n'
import GameIcon from '../GameIcon.vue'

const props = defineProps<{ row: ArtifactRow; still?: boolean }>()
defineEmits<{ open: [id: string] }>()
const rolls = computed(() => inferArtifactRolls(props.row.artifact))
const upgradeCounts = computed(() => rolls.value.map((rolls) => rolls.length ? rolls.length - 1 : null))
</script>

<template>
  <article class="relic-card">
    <div
      class="relic-card-band"
      :class="`rarity-${row.artifact.rarity}`"
      :style="itemBackground(row.artifact.rarity)"
    >
      <img
        :src="icon('artifact', row.artifact.setKey, row.artifact.slotKey)"
        alt=""
        class="relic-card-picture"
        loading="lazy"
      />
      <div class="relic-card-heading">
        <strong :title="row.name">{{ row.name }}</strong><span
          >{{ t(row.artifact.slotKey) }}
          <span class="relic-card-stars">{{ '★'.repeat(row.artifact.rarity) }}</span></span
        >
        <div class="relic-card-main">
          <span>{{ shortStat(row.artifact.mainStatKey) }}</span><b>{{
            formatArtifactValue(row.artifact.mainStatKey, row.mainValue)
          }}</b>
        </div>
      </div>
      <div class="relic-card-scores">
        <span>+{{ row.artifact.level }}</span
        ><span :title="t('artifactCvHint')">CV {{ row.cv.toFixed(1) }}</span
        ><span :title="t('artifactRvHint')">RV {{ row.rv }}%</span>
      </div>
    </div>
    <dl class="relic-card-substats">
      <div v-for="(stat, index) in row.artifact.substats" :key="stat.key">
        <dt>
          <span class="artifact-substat-count" :title="t('artifactRollCountHint')">{{ upgradeCounts[index] === null ? '?' : upgradeCounts[index] || '' }}</span>
          <span class="artifact-substat-name">{{ shortStat(stat.key) }}</span>
        </dt>
        <dd>{{ formatArtifactValue(stat.key, stat.value) }}</dd>
        <span class="roll-bars" aria-hidden="true"
          ><i v-for="(roll, n) in rolls[index]?.slice(1)" :key="n" :data-quality="roll.quality"
        /></span>
      </div>
      <div
        v-for="stat in row.artifact.unactivatedSubstats"
        :key="stat.key"
        class="artifact-unactivated-stat"
        :title="t('artifactUnactivatedHint')"
      >
        <dt>
          <span class="artifact-substat-count" aria-hidden="true"></span>
          <span class="artifact-substat-name">{{ shortStat(stat.key) }}</span>
        </dt>
        <dd>{{ formatArtifactValue(stat.key, stat.value) }}</dd>
      </div>
    </dl>
    <div class="relic-card-set">
      <span>{{ row.setName }}</span><Lock
        v-if="row.artifact.lock"
        :size="14"
        :aria-label="t('weaponLocked')"
      />
    </div>
    <footer class="relic-card-owner" :class="{ 'is-unequipped': !row.artifact.location }">
      <template v-if="row.artifact.location"
        ><GameIcon kind="character" :item-key="row.artifact.location" :rarity="0" /><span>{{
          row.ownerName
        }}</span></template
      >
      <span v-else>{{ t('weaponUnequipped') }}</span>
    </footer>
    <button
      v-if="!still"
      type="button"
      class="relic-card-open"
      aria-haspopup="dialog"
      :aria-label="t('artifactOpen', { name: row.name, level: row.artifact.level })"
      @click="$emit('open', row.id)"
    />
  </article>
</template>
