<script setup lang="ts">
import type { Artifact } from '../domain/types'
import { formatSub, gameName, slotNames, statName } from '../data/game'
import { artifactMainStat, displayStat } from '@gdt/game-data/stats'
import GameIcon from './GameIcon.vue'
import { LockKeyhole } from 'lucide-vue-next'
import { computed } from 'vue'
import { t } from '../i18n'
import { inferArtifactRolls } from '../data/artifact-rolls'
const props = defineProps<{ artifact: Artifact; compact?: boolean }>()
const rolls = computed(() => inferArtifactRolls(props.artifact))
const upgradeCounts = computed(() => rolls.value.map((rolls) => rolls.length ? rolls.length - 1 : null))
const mainStat = computed(() =>
  artifactMainStat(props.artifact.rarity, props.artifact.level, props.artifact.mainStatKey),
)
</script>
<template>
  <article class="artifact-card" :class="{ compact }">
    <div class="artifact-art" :class="`rarity-${artifact.rarity}`">
      <div>
        <span class="artifact-slot">{{ slotNames[artifact.slotKey] }}</span
        ><strong>{{ statName(artifact.mainStatKey) }}</strong
        ><b>{{
          mainStat === undefined
            ? '数值未提供'
            : formatSub(artifact.mainStatKey, displayStat(artifact.mainStatKey, mainStat))
        }}</b>
      </div>
      <GameIcon
        kind="artifact"
        :item-key="artifact.setKey"
        :slot="artifact.slotKey"
        :rarity="artifact.rarity"
      />
      <span class="artifact-stars">{{ '★'.repeat(artifact.rarity) }}</span
      ><span class="level-badge">+{{ artifact.level }}</span>
    </div>
    <div class="artifact-content">
      <strong class="set-name">{{ gameName('sets', artifact.setKey) }}</strong>
      <dl>
        <template v-for="(sub, index) in artifact.substats" :key="sub.key"
          ><dt>
            <span class="artifact-substat-count">{{ upgradeCounts[index] === null ? '?' : upgradeCounts[index] || '' }}</span>
            <span class="artifact-substat-name">{{ statName(sub.key) }}</span>
          </dt>
          <dd>
            <span>+{{ formatSub(sub.key, sub.value) }}</span>
            <span class="roll-bars" aria-hidden="true">
              <i v-for="(roll, n) in rolls[index]?.slice(1)" :key="n" :data-quality="roll.quality" />
            </span>
          </dd></template
        >
        <template v-for="sub in artifact.unactivatedSubstats" :key="sub.key">
          <dt class="artifact-unactivated-stat" :title="t('artifactUnactivatedHint')">
            <span class="artifact-substat-count" aria-hidden="true"></span>
            <span class="artifact-substat-name">{{ statName(sub.key) }}</span>
          </dt>
          <dd class="artifact-unactivated-stat" :title="t('artifactUnactivatedHint')"><span>+{{ formatSub(sub.key, sub.value) }}</span></dd>
        </template>
      </dl>
      <footer>
        <span>{{ artifact.location ? gameName('characters', artifact.location) : '未装备' }}</span
        ><LockKeyhole v-if="artifact.lock" :size="13" aria-label="已锁定" role="img" />
      </footer>
    </div>
  </article>
</template>
