<script setup lang="ts">
import { computed } from 'vue'
import {
  ArrowUpRight,
  ArrowRight,
  UsersRound,
  Sword,
  Flower2,
  History,
  Upload,
  Database,
  ShieldCheck,
  Sparkles,
  Clock3,
} from 'lucide-vue-next'
import { useWorkspace } from '../stores/workspace'
import GameIcon from '../components/GameIcon.vue'
import UiEmpty from '../components/ui/UiEmpty.vue'
import UiStat from '../components/ui/UiStat.vue'
import { gameName, characterInfo } from '../data/game'
const store = useWorkspace()
defineEmits<{ import: [] }>()
const current = computed(() => store.active)
const inventory = computed(() => current.value?.inventory)
const counts = computed(() => [
  {
    label: '已拥有角色',
    value: inventory.value?.characters.length ?? 0,
    icon: UsersRound,
    color: 'indigo',
    path: '/characters',
    unit: '位',
  },
  {
    label: '武器收藏',
    value: inventory.value?.weapons.length ?? 0,
    icon: Sword,
    color: 'blue',
    path: '/weapons',
    unit: '把',
  },
  {
    label: '背包圣遗物',
    value: inventory.value?.artifacts.length ?? 0,
    icon: Flower2,
    color: 'amber',
    path: '/artifacts',
    unit: '件',
  },
  {
    label: '本地快照',
    value: store.data.snapshots.length,
    icon: History,
    color: 'green',
    path: '/snapshots',
    unit: '份',
  },
])
const distribution = computed(() =>
  [5, 4, 3, 2, 1].map((rarity) => ({
    rarity,
    count: inventory.value?.artifacts.filter((a) => a.rarity === rarity).length ?? 0,
  })),
)
const maxCount = computed(() => Math.max(1, ...distribution.value.map((d) => d.count)))
const date = (time: number) => new Date(time).toLocaleString('zh-CN')
</script>
<template>
  <section v-if="!current" class="panel">
    <UiEmpty title="暂无快照"
      ><template #icon><History :size="28" /></template
      ><button type="button" class="primary" @click="$emit('import')">
        <Upload :size="16" />导入
      </button></UiEmpty
    >
  </section>
  <template v-else>
    <div class="stat-grid">
      <RouterLink v-for="card in counts" :key="card.label" :to="card.path"
        ><UiStat :label="card.label" :value="card.value"
      /></RouterLink>
    </div>
    <div class="overview-grid">
      <section class="panel">
        <div class="section-heading">
          <h2>我的角色</h2>
          <RouterLink to="/characters" class="text-button"
            >查看全部<ArrowRight :size="14"
          /></RouterLink>
        </div>
        <div v-if="inventory?.characters.length" class="roster-preview">
          <RouterLink
            v-for="c in inventory.characters.slice(0, 8)"
            :key="c.key"
            to="/characters"
            class="roster-mini"
            ><GameIcon
              kind="character"
              :item-key="c.key"
              :rarity="characterInfo(c.key)?.rarity"
              :label="gameName('characters', c.key)"
            /><strong>{{ gameName('characters', c.key) }}</strong
            ><small>Lv.{{ c.level }} · {{ c.constellation }} 命</small></RouterLink
          >
        </div>
        <div v-else class="inline-empty">
          <UsersRound :size="30" />
          <p>导入数据后，在这里查看角色收藏。</p>
        </div>
      </section>
      <section class="panel">
        <div class="section-heading">
          <h2>圣遗物星级分布</h2>
          <span class="muted">{{ inventory?.artifacts.length ?? 0 }} 件</span>
        </div>
        <div class="distribution">
          <div v-for="d in distribution" :key="d.rarity" class="distribution-row">
            <span>{{ d.rarity }} 星</span>
            <div class="bar-track">
              <div
                :class="`rarity-${d.rarity}`"
                :style="{ width: `${(d.count / maxCount) * 100}%` }"
              ></div>
            </div>
            <strong>{{ d.count }}</strong>
          </div>
        </div>
        <div class="panel-foot">
          已装备 {{ inventory?.artifacts.filter((a) => a.location).length ?? 0 }} 件<span
            >满级
            {{
              inventory?.artifacts.filter((a) => a.level === [0, 4, 4, 12, 16, 20][a.rarity])
                .length ?? 0
            }}
            件</span
          >
        </div>
      </section>
    </div>
    <section class="panel snapshot-preview">
      <div class="section-heading">
        <h2><Clock3 :size="18" />最近快照</h2>
        <RouterLink to="/snapshots" class="text-button"
          >管理快照<ArrowRight :size="14"
        /></RouterLink>
      </div>
      <div v-if="store.data.snapshots.length" class="table-wrap">
        <table>
          <caption class="visually-hidden">
            最近导入的快照
          </caption>
          <thead>
            <tr>
              <th scope="col">快照</th>
              <th scope="col">导入时间</th>
              <th scope="col">角色</th>
              <th scope="col">武器</th>
              <th scope="col">圣遗物</th>
              <th scope="col">状态</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="s in store.data.snapshots.slice(0, 4)" :key="s.id">
              <td>
                <span class="table-name"><Database :size="16" />{{ s.name }}</span>
              </td>
              <td>{{ date(s.importedAt) }}</td>
              <td>{{ s.inventory.characters.length }}</td>
              <td>{{ s.inventory.weapons.length }}</td>
              <td>{{ s.inventory.artifacts.length }}</td>
              <td>
                <span v-if="s.id === store.data.activeId" class="pill success">使用中</span
                ><button
                  v-else
                  type="button"
                  class="text-button"
                  @click="store.activate(s.id).catch(() => {})"
                >
                  切换到此快照
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else class="inline-empty">
        <History :size="28" />
        <p>每次导入都是一份独立快照，你可以随时切换。</p>
      </div>
    </section>
    <section v-if="current?.warnings.length" class="banner warning">
      <strong>导入提示</strong>
      <p v-for="w in current.warnings" :key="w">{{ w }}</p>
    </section>
  </template>
</template>
