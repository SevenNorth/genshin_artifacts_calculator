<script setup lang="ts">
import type { Character } from '../../domain/types'
import { characterInfo, gameName } from '../../data/game'
import GameIcon from '../GameIcon.vue'
defineProps<{ character: Character }>()
</script>
<template>
  <span class="optimizer-character-art">
    <GameIcon
      kind="character"
      :item-key="character.key"
      :rarity="characterInfo(character.key)?.rarity"
      :label="gameName('characters', character.key)"
    />
    <span class="optimizer-character-constellation" :aria-label="`${character.constellation} 命`">{{
      character.constellation
    }}</span>
    <span class="optimizer-character-level">Lv. {{ character.level }}</span>
  </span>
</template>
