<script setup lang="ts">
import { TALENTS, type CharacterView } from '../../data/characters'
import { t } from '../../i18n'
defineProps<{ talent: CharacterView['talent'] }>()
</script>
<template>
  <span class="talent-chips">
    <span
      v-for="key in TALENTS"
      :key="key"
      :title="t(key)"
      :class="{ gold: talent[key] === 10, silver: talent[key] === 9, low: (talent[key] ?? 0) <= 5 }"
    >
      <span class="visually-hidden">{{ t(key) }} </span>{{ talent[key] ?? '—' }}
    </span>
  </span>
</template>
<style scoped>
.talent-chips {
  display: flex;
  gap: 4px;
  font-variant-numeric: tabular-nums;
}
.talent-chips > span {
  display: grid;
  place-items: center;
  min-inline-size: 30px;
  block-size: 27px;
  border-radius: 7px;
  color: var(--secondary);
  background: color-mix(in srgb, var(--surface) 90%, transparent);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--line) 55%, transparent);
}
.talent-chips .low {
  color: var(--muted);
}
.talent-chips .silver {
  box-shadow: inset 0 0 0 1.5px #8494ac;
  color: var(--ink);
  font-weight: 600;
}
.talent-chips .gold {
  background: linear-gradient(#ffe36a, #f5c942);
  color: #854008;
  font-weight: 750;
  box-shadow: 0 2px 4px #713f7133;
}
</style>
