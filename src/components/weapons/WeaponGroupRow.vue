<script setup lang="ts">
import { ArrowUp, Lock } from 'lucide-vue-next'
import { gameName, itemCellBackground } from '../../data/game'
import { type WeaponGroup } from '../../data/weapons'
import { t } from '../../i18n'
import GameIcon from '../GameIcon.vue'

defineProps<{ group: WeaponGroup }>()
defineEmits<{ open: [id: string] }>()
</script>

<template>
  <article class="panel armory-group">
    <button
      type="button"
      class="armory-group-identity"
      aria-haspopup="dialog"
      :aria-label="t('weaponDetail', { name: group.name })"
      @click="$emit('open', group.best.id)"
    >
      <GameIcon
        kind="weapon"
        :item-key="group.key"
        :ascension="group.best.ascension"
        :rarity="group.rarity ?? 0"
        :style="itemCellBackground(group.rarity, true)"
        :label="group.name"
      />
      <span
        ><strong>{{ group.name }}</strong
        ><small
          ><span v-if="group.rarity" class="stars">{{ '★'.repeat(group.rarity) }}</span>
          {{ group.type ? gameName('weaponTypes', group.type) : t('missing') }}</small
        ></span
      >
    </button>
    <div class="armory-copy-chips">
      <button
        v-for="row in group.rows.slice(0, 4)"
        :key="row.id"
        type="button"
        class="armory-copy-chip"
        aria-haspopup="dialog"
        @click="$emit('open', row.id)"
      >
        <GameIcon
          v-if="row.location"
          kind="character"
          :item-key="row.location"
          :label="row.ownerName"
        />
        <span v-if="row.location">{{ row.ownerName }}</span>
        <span>Lv. {{ row.level }} / R{{ row.refinement }}</span>
        <Lock v-if="row.lock" :size="12" :aria-label="t('weaponLocked')" />
        <span v-if="row.count > 1">×{{ row.count }}</span>
      </button>
      <button
        v-if="group.rows.length > 4"
        type="button"
        class="text-button"
        @click="$emit('open', group.best.id)"
      >
        +{{ group.rows.length - 4 }}
      </button>
    </div>
    <span v-if="group.refine" class="armory-refinable" :title="t('weaponRefineHint')"
      ><ArrowUp :size="14" />{{ t('weaponRefinable') }}</span
    >
    <span class="armory-group-count">{{ t('weaponCopies', { count: group.count }) }}</span>
  </article>
</template>
