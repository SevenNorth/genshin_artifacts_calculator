<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowRight, Lock, X } from 'lucide-vue-next'
import { weaponLevelCap, type WeaponGroup } from '../../data/weapons'
import { t } from '../../i18n'
import { Dialog, DialogContent, DialogTitle } from '../ui/dialog'
import GameIcon from '../GameIcon.vue'
import RefinementMarks from './RefinementMarks.vue'
import WeaponDetails from './WeaponDetails.vue'

const props = defineProps<{
  group: WeaponGroup | null
  selectedId: string
}>()
const emit = defineEmits<{ close: []; select: [id: string] }>()
const closeButton = ref<HTMLButtonElement>()
const selected = computed(
  () =>
    props.group?.rows.find((row) =>
      row.instances.some((weapon) => weapon.id === props.selectedId),
    ) ?? props.group?.best,
)
const equippedCopies = computed(
  () =>
    props.group?.rows.filter((row) => row.location).reduce((sum, row) => sum + row.count, 0) ?? 0,
)
function onOpenChange(open: boolean) {
  if (!open) emit('close')
}
function onOpenAutoFocus(event: Event) {
  event.preventDefault()
  closeButton.value?.focus()
}
</script>

<template>
  <Dialog :open="!!group" @update:open="onOpenChange">
    <DialogContent
      class="armory-dialog"
      overlay-class="armory-dialog-overlay"
      :show-close-button="false"
      :aria-describedby="undefined"
      @open-auto-focus="onOpenAutoFocus"
    >
      <template v-if="group && selected">
        <header class="armory-dialog-header">
          <DialogTitle as="h1">{{ group.name }}</DialogTitle>
          <button
            ref="closeButton"
            type="button"
            class="icon-button"
            :aria-label="t('close')"
            @click="$emit('close')"
          >
            <X :size="20" />
          </button>
        </header>
        <div class="armory-dialog-body">
          <WeaponDetails :weapon="selected" :exp="selected.exp" />
          <ul
            v-if="group.refine"
            class="armory-refine-targets"
            :aria-label="t('weaponRefinable')"
            :title="t('weaponRefineHint')"
          >
            <li v-for="target in group.refine.targets" :key="target.id">
              <span>{{ target.ownerName }}</span><span
                >R{{ target.from }} <ArrowRight :size="12" /> R{{ target.to }}</span
              >
            </li>
          </ul>
          <p class="armory-copy-summary">
            <span>{{ t('weaponCopies', { count: group.count }) }}</span
            ><span v-if="equippedCopies">{{
              t('weaponEquippedCopies', { count: equippedCopies })
            }}</span>
          </p>
          <section class="armory-copy-list" :aria-label="t('weaponAllCopies')">
            <button
              v-for="row in group.rows"
              :key="row.id"
              type="button"
              :aria-pressed="row.id === selected.id"
              @click="$emit('select', row.id)"
            >
              <span class="armory-copy-level">Lv. {{ row.level }}/{{ weaponLevelCap(row) }}</span
              ><span>R{{ row.refinement }}</span
              ><RefinementMarks :rank="row.refinement" small />
              <Lock v-if="row.lock" :size="13" :aria-label="t('weaponLocked')" /><span
                v-else
                class="armory-copy-lock-space"
              ></span>
              <GameIcon
                v-if="row.location"
                kind="character"
                :item-key="row.location"
                :rarity="0"
              /><span>{{ row.ownerName || t('weaponUnequipped') }}</span
              ><span v-if="row.count > 1" class="armory-copy-count">×{{ row.count }}</span>
            </button>
          </section>
        </div>
      </template>
    </DialogContent>
  </Dialog>
</template>
