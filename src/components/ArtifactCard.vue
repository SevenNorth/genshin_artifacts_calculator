<script setup lang="ts">
import type { Artifact } from '../domain/types'
import { formatSub, gameName, slotNames, statName } from '../data/game'
import { artifactMainStat, displayStat } from '@gdt/game-data/stats'
import GameIcon from './GameIcon.vue'
import { LockKeyhole } from 'lucide-vue-next'
import { computed } from 'vue'
const props = defineProps<{ artifact: Artifact; compact?: boolean }>()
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
        <template v-for="sub in artifact.substats" :key="sub.key"
          ><dt>{{ statName(sub.key) }}</dt>
          <dd>+{{ formatSub(sub.key, sub.value) }}</dd></template
        >
      </dl>
      <footer>
        <span>{{ artifact.location ? gameName('characters', artifact.location) : '未装备' }}</span
        ><LockKeyhole v-if="artifact.lock" :size="13" aria-label="已锁定" role="img" />
      </footer>
    </div>
  </article>
</template>
