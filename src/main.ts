import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { createRouter, createWebHashHistory } from 'vue-router'
import App from './App.vue'
import OverviewPage from './pages/OverviewPage.vue'
import ArtifactsPage from './pages/ArtifactsPage.vue'
import WeaponsPage from './pages/WeaponsPage.vue'
import CharactersPage from './pages/CharactersPage.vue'
import OptimizerPage from './pages/OptimizerPage.vue'
import SnapshotsPage from './pages/SnapshotsPage.vue'
import SavedPage from './pages/SavedPage.vue'
import './tailwind.css'
import './style.css'
import './characters.css'
import './weapons.css'
import './artifacts.css'
import './optimizer.css'

const routes = [
  { path: '/', component: OverviewPage, meta: { title: '总览' } },
  { path: '/optimizer', component: OptimizerPage, meta: { title: '配装计算' } },
  { path: '/characters', component: CharactersPage, meta: { title: '角色' } },
  { path: '/weapons', component: WeaponsPage, meta: { title: '武器' } },
  {
    path: '/artifacts',
    component: ArtifactsPage,
    meta: { title: '圣遗物' },
  },
  { path: '/snapshots', component: SnapshotsPage, meta: { title: '快照管理' } },
  { path: '/saved', component: SavedPage, meta: { title: '收藏方案' } },
  { path: '/:pathMatch(.*)*', redirect: '/' },
]
const router = createRouter({
  history: createWebHashHistory(),
  routes,
})
router.afterEach((to) => {
  document.title = `${to.meta.title} · 圣遗物计算器`
})
createApp(App).use(createPinia()).use(router).mount('#app')
