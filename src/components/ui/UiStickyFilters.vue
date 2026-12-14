<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

const filters = ref<HTMLElement>()
const isStuck = ref(false)
let scrollContainer: HTMLElement | null = null
let resizeObserver: ResizeObserver | undefined

function updateStuck() {
  if (!filters.value || !scrollContainer) return
  isStuck.value =
    scrollContainer.scrollTop > 0 &&
    filters.value.getBoundingClientRect().top <= scrollContainer.getBoundingClientRect().top
}

onMounted(() => {
  scrollContainer = filters.value!.closest('main')
  scrollContainer!.addEventListener('scroll', updateStuck, { passive: true })
  resizeObserver = new ResizeObserver(updateStuck)
  resizeObserver.observe(scrollContainer!)
  resizeObserver.observe(filters.value!)
  updateStuck()
})

onBeforeUnmount(() => {
  scrollContainer?.removeEventListener('scroll', updateStuck)
  resizeObserver?.disconnect()
})
</script>

<template>
  <search ref="filters" :class="{ 'is-stuck': isStuck }"><slot /></search>
</template>
