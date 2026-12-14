import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { createRouter, createWebHashHistory } from 'vue-router'
import App from './App.vue'
import OverviewPage from './pages/OverviewPage.vue'
import InventoryPage from './pages/InventoryPage.vue'
import CharactersPage from './pages/CharactersPage.vue'
import OptimizerPage from './pages/OptimizerPage.vue'
import SnapshotsPage from './pages/SnapshotsPage.vue'
import SavedPage from './pages/SavedPage.vue'
import './style.css'
import './characters.css'

const routes = [
  { path: '/', component: OverviewPage, meta: { title: '总览' } },
  { path: '/optimizer', component: OptimizerPage, meta: { title: '配装计算' } },
  { path: '/characters', component: CharactersPage, meta: { title: '角色' } },
  ...(['weapons', 'artifacts'] as const).map((kind) => ({
    path: `/${kind}`,
    component: InventoryPage,
    props: { kind },
    meta: { title: { characters: '角色', weapons: '武器', artifacts: '圣遗物' }[kind] },
  })),
  { path: '/snapshots', component: SnapshotsPage, meta: { title: '快照管理' } },
  { path: '/saved', component: SavedPage, meta: { title: '收藏方案' } },
  { path: '/:pathMatch(.*)*', redirect: '/' },
]
const router = createRouter({
  history: createWebHashHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 }),
})
router.afterEach((to) => {
  document.title = `${to.meta.title} · 圣遗物计算器`
})
createApp(App).use(createPinia()).use(router).mount('#app')
