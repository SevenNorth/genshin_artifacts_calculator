<script setup lang="ts">
import { computed, onMounted, ref, watch, nextTick } from 'vue'
import { useRoute } from 'vue-router'
import {
  LayoutDashboard,
  Sparkles,
  UsersRound,
  Sword,
  Gem,
  History,
  Bookmark,
  Upload,
  HardDrive,
  Sun,
  Moon,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-vue-next'
import ImportDialog from './components/ImportDialog.vue'
import AppearanceButton from './components/AppearanceButton.vue'
import { Button } from '@/components/ui/button'
import { useWorkspace } from './stores/workspace'
import { locale, t, type MessageKey } from './i18n'
import { Toaster } from 'vue-sonner'
import 'vue-sonner/style.css'
const store = useWorkspace()
const route = useRoute()
const importDialog = ref<InstanceType<typeof ImportDialog>>()
const mobileOpen = ref(false)
const mainTitle = ref<HTMLElement>()
const navigation = [
  { path: '/', name: '总览', icon: LayoutDashboard },
  { path: '/optimizer', name: '配装计算', icon: Sparkles },
  { path: '/characters', name: '角色', icon: UsersRound, count: 'characters' },
  { path: '/weapons', name: '武器', icon: Sword, count: 'weapons' },
  { path: '/artifacts', name: '圣遗物', icon: Gem, count: 'artifacts' },
  { path: '/snapshots', name: '快照管理', icon: History },
  { path: '/saved', name: '收藏方案', icon: Bookmark },
] as const
const navKeys: Record<string, MessageKey> = {
  '/': 'overview',
  '/optimizer': 'optimizer',
  '/characters': 'characters',
  '/weapons': 'weapons',
  '/artifacts': 'artifacts',
  '/snapshots': 'snapshots',
  '/saved': 'saved',
}
const pageTitle = computed(() => t(navKeys[route.path] ?? 'app'))
watch(
  () => store.data.locale,
  (value) => {
    locale.value = value === 'en' ? 'en' : 'zh-CN'
  },
  { immediate: true },
)
watch(
  [locale, pageTitle],
  () => {
    document.documentElement.lang = locale.value
    document.title = `${pageTitle.value} · ${t('app')}`
  },
  { immediate: true },
)
onMounted(() => store.init())
watch(
  () => route.path,
  async () => {
    mobileOpen.value = false
    await nextTick()
    mainTitle.value?.scrollTo(0, 0)
    mainTitle.value?.focus({ preventScroll: true })
  },
)
watch(
  () => store.data.theme,
  (theme) => (document.documentElement.dataset.theme = theme),
  { immediate: true },
)
function toggleTheme() {
  store.data.theme = store.data.theme === 'light' ? 'dark' : 'light'
  store.persist().catch(() => {})
}
function toggleSidebar() {
  store.data.sidebarCollapsed = !store.data.sidebarCollapsed
  store.persist().catch(() => {})
}
</script>
<template>
  <a href="#main-content" class="skip-link" @click.prevent="mainTitle?.focus()">{{ t('skip') }}</a>
  <div class="app-shell" :class="{ 'sidebar-collapsed': store.data.sidebarCollapsed }">
    <aside class="sidebar" :class="{ 'mobile-open': mobileOpen }">
      <div class="brand-row">
        <RouterLink to="/" class="brand"
          ><span class="brand-mark"><Sparkles :size="20" /></span
          ><span>{{ t('app') }}</span></RouterLink
        ><button
          type="button"
          class="icon-button sidebar-toggle"
          :aria-label="t(store.data.sidebarCollapsed ? 'expandSidebar' : 'collapseSidebar')"
          :title="t(store.data.sidebarCollapsed ? 'expandSidebar' : 'collapseSidebar')"
          :aria-expanded="!store.data.sidebarCollapsed"
          aria-controls="main-nav"
          @click="toggleSidebar"
        >
          <PanelLeftOpen v-if="store.data.sidebarCollapsed" :size="18" /><PanelLeftClose
            v-else
            :size="18"
          />
        </button>
      </div>
      <button
        type="button"
        class="mobile-close icon-button"
        :aria-label="t('closeMenu')"
        @click="mobileOpen = false"
      >
        <X :size="20" />
      </button>
      <nav id="main-nav" aria-label="主要">
        <RouterLink
          v-for="nav in navigation"
          :key="nav.path"
          :to="nav.path"
          :title="t(navKeys[nav.path]!)"
          :aria-label="t(navKeys[nav.path]!)"
          :class="{ active: route.path === nav.path }"
          ><component :is="nav.icon" :size="19" /><span>{{
            t(navKeys[nav.path]!)
          }}</span></RouterLink
        >
      </nav>
    </aside>
    <div v-if="mobileOpen" class="mobile-backdrop" @click="mobileOpen = false"></div>
    <div class="workspace">
      <header class="topbar">
        <div class="breadcrumb">
          <button
            type="button"
            class="mobile-menu icon-button"
            :aria-label="t('openMenu')"
            :aria-expanded="mobileOpen"
            @click="mobileOpen = !mobileOpen"
          >
            <Menu :size="21" />
          </button>
          <h1 tabindex="-1">{{ pageTitle }}</h1>
        </div>
        <div class="topbar-actions">
          <AppearanceButton />
          <button
            type="button"
            class="icon-button"
            :aria-label="t(store.data.theme === 'light' ? 'dark' : 'light')"
            @click="toggleTheme"
          >
            <Moon v-if="store.data.theme === 'light'" :size="18" /><Sun v-else :size="18" /></button
          ><Button
            type="button"
            class="import-button h-auto min-h-[40px] gap-[8px] rounded-[8px] py-[9px] font-semibold shadow-sm hover:bg-indigo-700 has-[>svg]:px-[16px]"
            @click="importDialog?.open()"
          >
            <Upload class="size-[16px]" />{{ t('import') }}
          </Button>
        </div>
      </header>
      <main id="main-content" ref="mainTitle" tabindex="-1">
        <div v-if="store.storageError" class="banner warning" role="alert">
          {{ store.storageError }}
        </div>
        <div v-if="store.status" class="status-toast" role="status">
          <span>{{ store.status }}</span
          ><button
            type="button"
            :aria-label="t('close')"
            class="icon-button"
            @click="store.status = ''"
          >
            <X :size="14" />
          </button>
        </div>
        <div v-if="!store.ready" class="empty-state">
          <HardDrive :size="32" />
          <h1 tabindex="-1">{{ t('loadingWorkspace') }}</h1>
        </div>
        <RouterView v-else v-slot="{ Component, route: viewRoute }"
          ><component :is="Component" :key="viewRoute.path" @import="importDialog?.open()"
        /></RouterView>
      </main>
    </div>
  </div>
  <ImportDialog ref="importDialog" />
  <Toaster :theme="store.data.theme" position="top-right" :duration="3000" close-button rich-colors />
</template>
