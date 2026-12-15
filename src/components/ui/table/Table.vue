<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { cn } from 'cn'

const props = defineProps<{
  class?: HTMLAttributes['class']
}>()
</script>

<template>
  <!-- 滚动容器由页面提供，避免改变吸顶表头的参照物。 -->
  <table data-slot="table" :class="cn('w-full caption-bottom text-sm', props.class)">
    <slot />
  </table>
</template>
