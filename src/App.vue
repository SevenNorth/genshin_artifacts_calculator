<script setup lang="ts">
import { computed, onMounted, ref, watch, nextTick } from 'vue'
import { useRoute } from 'vue-router'
import {
  LayoutDashboard,
  Sparkles,
  UsersRound,
  Sword,
  Flower2,
  History,
  Bookmark,
  Upload,
  HardDrive,
  Sun,
  Moon,
  Menu,
  ChevronDown,
  X,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-vue-next'
import ImportDialog from './components/ImportDialog.vue'
import { useWorkspace } from './stores/workspace'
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
  { path: '/artifacts', name: '圣遗物', icon: Flower2, count: 'artifacts' },
  { path: '/snapshots', name: '快照管理', icon: History },
  { path: '/saved', name: '收藏方案', icon: Bookmark },
] as const
onMounted(() => store.init())
watch(
  () => route.path,
  async () => {
    mobileOpen.value = false
    await nextTick()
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
function changeSnapshot(event: Event) {
  store.activate((event.target as HTMLSelectElement).value).catch(() => {})
}
</script>
<template>
  <a href="#main-content" class="skip-link" @click.prevent="mainTitle?.focus()">跳到主要内容</a>
  <div class="app-shell" :class="{ 'sidebar-collapsed': store.data.sidebarCollapsed }">
    <aside class="sidebar" :class="{ 'mobile-open': mobileOpen }">
      <div class="brand-row">
        <RouterLink to="/" class="brand"
          ><span class="brand-mark"><Sparkles :size="20" /></span
          ><span>圣遗物计算器</span></RouterLink
        ><button
          type="button"
          class="icon-button sidebar-toggle"
          :aria-label="store.data.sidebarCollapsed ? '展开侧栏' : '折叠侧栏'"
          :title="store.data.sidebarCollapsed ? '展开侧栏' : '折叠侧栏'"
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
        aria-label="关闭菜单"
        @click="mobileOpen = false"
      >
        <X :size="20" />
      </button>
      <nav id="main-nav" aria-label="主要">
        <RouterLink
          v-for="nav in navigation"
          :key="nav.path"
          :to="nav.path"
          :title="nav.name"
          :aria-label="nav.name"
          :class="{ active: route.path === nav.path }"
          ><component :is="nav.icon" :size="19" /><span>{{ nav.name }}</span></RouterLink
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
            aria-label="打开菜单"
            :aria-expanded="mobileOpen"
            @click="mobileOpen = !mobileOpen"
          >
            <Menu :size="21" />
          </button>
          <h1 tabindex="-1">{{ route.meta.title }}</h1>
        </div>
        <div class="topbar-actions">
          <label for="active-snapshot" class="visually-hidden">当前数据快照</label>
          <div class="snapshot-select">
            <History :size="15" /><select
              id="active-snapshot"
              :value="store.data.activeId"
              :disabled="!store.data.snapshots.length"
              @change="changeSnapshot"
            >
              <option v-if="!store.data.snapshots.length" value="">尚未导入数据</option>
              <option v-for="s in store.data.snapshots" :key="s.id" :value="s.id">
                {{ s.name }}
              </option></select
            ><ChevronDown :size="14" />
          </div>
          <button
            type="button"
            class="icon-button"
            :aria-label="store.data.theme === 'light' ? '切换深色模式' : '切换浅色模式'"
            @click="toggleTheme"
          >
            <Moon v-if="store.data.theme === 'light'" :size="18" /><Sun v-else :size="18" /></button
          ><button type="button" class="primary import-button" @click="importDialog?.open()">
            <Upload :size="16" />导入数据
          </button>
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
            aria-label="关闭提示"
            class="icon-button"
            @click="store.status = ''"
          >
            <X :size="14" />
          </button>
        </div>
        <div v-if="!store.ready" class="empty-state">
          <HardDrive :size="32" />
          <h1 tabindex="-1">正在读取本地工作空间</h1>
        </div>
        <RouterView v-else v-slot="{ Component, route: viewRoute }"
          ><component :is="Component" :key="viewRoute.path" @import="importDialog?.open()"
        /></RouterView>
      </main>
    </div>
  </div>
  <ImportDialog ref="importDialog" />
</template>
