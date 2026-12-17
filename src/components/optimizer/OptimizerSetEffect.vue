<script setup lang="ts">
import { ref, watch } from 'vue'
import type { SetDetail } from '@gdt/game-data/details'
import { setDetail } from '../../data/details'
import { gameName } from '../../data/game'
import { locale } from '../../i18n'
import GameText from '../characters/GameText.vue'

const props = defineProps<{ setKey: string }>()
const detail = ref<SetDetail>()
const loading = ref(false)
const error = ref('')
const retry = ref(0)
watch(
  [() => props.setKey, locale, retry],
  async ([key, language], _, onCleanup) => {
    let cancelled = false
    onCleanup(() => {
      cancelled = true
    })
    loading.value = true
    error.value = ''
    detail.value = undefined
    try {
      const loaded = await setDetail(key, language)
      if (!cancelled) detail.value = loaded
    } catch (cause) {
      if (!cancelled)
        error.value = `套装效果加载失败：${cause instanceof Error ? cause.message : String(cause)}`
    } finally {
      if (!cancelled) loading.value = false
    }
  },
  { immediate: true },
)
</script>
<template>
  <strong class="optimizer-set-effect-title">{{ gameName('sets', setKey) }}</strong>
  <p v-if="loading" class="muted">正在加载套装效果…</p>
  <div v-else-if="error" role="alert">
    <p>{{ error }}</p>
    <button type="button" class="text-button" @click="retry++">重试</button>
  </div>
  <template v-else-if="detail?.bonuses.length"
    ><section v-for="bonus in detail.bonuses" :key="bonus.pieces">
      <strong>{{ bonus.pieces }} 件套</strong><GameText :text="bonus.description" /></section
  ></template>
  <p v-else class="muted">未提供套装效果。</p>
</template>
