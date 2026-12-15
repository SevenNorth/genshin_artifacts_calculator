// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, type App } from 'vue'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import WeaponsPage from '../src/pages/WeaponsPage.vue'
import { useWorkspace } from '../src/stores/workspace'
import { createSnapshot } from '../src/domain/import'
import { weaponDetail } from '../src/data/details'
import { locale } from '../src/i18n'
import { inventoryFixture } from './fixtures'

vi.mock('../src/data/details', () => ({ weaponDetail: vi.fn() }))
const syntheticText = () => ({
  name: 'Synthetic passive',
  refinements: Array.from({ length: 5 }, (_, i) => `Synthetic rank ${i + 1}`),
  lore: 'Synthetic lore',
})
beforeEach(() => {
  locale.value = 'zh-CN'
  vi.mocked(weaponDetail).mockReset().mockResolvedValue(syntheticText())
})
let app: App | undefined
afterEach(async () => {
  app?.unmount()
  app = undefined
  await nextTick()
  document.body.innerHTML = ''
  locale.value = 'zh-CN'
  vi.restoreAllMocks()
})
async function settle() {
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
}
const weapon = (changes: Record<string, unknown> = {}) => ({
  key: 'EngulfingLightning',
  level: 90,
  ascension: 6,
  refinement: 1,
  location: '',
  lock: false,
  ...changes,
})
async function mountPage(
  weapons = [
    weapon({ location: 'RaidenShogun' }),
    weapon({ level: 80, refinement: 2 }),
    weapon({ level: 80, refinement: 2 }),
    weapon({ level: 1, ascension: 0 }),
    weapon({ key: 'FavoniusSword' }),
    weapon({ key: 'DullBlade', level: 70, ascension: 4 }),
  ],
) {
  const pinia = createPinia()
  const store = useWorkspace(pinia)
  const snapshot = createSnapshot({ ...inventoryFixture(1), weapons }, 'synthetic-weapons.json')
  store.data.snapshots = [snapshot]
  store.data.activeId = snapshot.id
  store.data.config.characterKey = 'RaidenShogun'
  const persist = vi.spyOn(store, 'persist').mockResolvedValue()
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/weapons', component: WeaponsPage },
      { path: '/optimizer', component: { render: () => null } },
    ],
  })
  await router.push('/weapons')
  const host = document.createElement('div')
  document.body.append(host)
  app = createApp({ render: () => h(WeaponsPage) })
  app.use(pinia).use(router).mount(host)
  await settle()
  return { store, persist, router, snapshot }
}
function button(label: string) {
  const found = [...document.querySelectorAll<HTMLButtonElement>('button')].find(
    (element) =>
      element.getAttribute('aria-label') === label || element.textContent?.trim() === label,
  )
  expect(found, `Missing button: ${label}`).toBeDefined()
  return found!
}
function inputSearch(query: string) {
  const input = document.getElementById('weapon-search') as HTMLInputElement
  input.value = query
  input.dispatchEvent(new Event('input', { bubbles: true }))
}
function openTile() {
  document.querySelector<HTMLButtonElement>('.armory-tile')!.click()
}
async function chooseSelect(id: string, label: string) {
  const trigger = document.getElementById(id)!
  trigger.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
  )
  await vi.waitFor(() =>
    expect(
      [...document.querySelectorAll('[role="option"]')].some(
        (option) => option.textContent?.trim() === label,
      ),
    ).toBe(true),
  )
  const option = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(
    (option) => option.textContent?.trim() === label,
  )!
  option.click()
  await settle()
}

describe('weapons page', () => {
  it('shares filters and sort across three views while keeping the inventory intact', async () => {
    const { store, snapshot } = await mountPage()
    expect(document.querySelectorAll('.armory-tile')).toHaveLength(5)
    const polearm = [
      ...document.querySelectorAll<HTMLButtonElement>('.armory-filter-chips button'),
    ].find((element) => element.textContent?.includes('长柄'))!
    polearm.click()
    await settle()
    expect(document.querySelectorAll('.armory-tile')).toHaveLength(3)
    button('列表').click()
    await settle()
    expect(document.querySelectorAll('.armory-table tbody tr')).toHaveLength(3)
    button('数量').click()
    await settle()
    expect(document.querySelector('.armory-table tbody tr')?.textContent).toContain('×2')
    button('按武器').click()
    await settle()
    expect(document.querySelectorAll('.armory-group')).toHaveLength(1)
    expect(document.querySelector('.armory-group-count')?.textContent).toBe('4 把')
    expect(store.data.snapshots[0]!.inventory.weapons.map((copy) => copy.id)).toEqual(
      snapshot.inventory.weapons.map((copy) => copy.id),
    )
    expect(store.data.snapshots[0]!.inventory.weapons).toHaveLength(6)
  })

  it('shows the whole bag, paginates only the table and restores its page after view changes', async () => {
    await mountPage(
      Array.from({ length: 45 }, (_, index) =>
        weapon({ level: index + 1, ascension: index < 20 ? 0 : index < 40 ? 1 : 2 }),
      ),
    )
    expect(document.querySelectorAll('.armory-tile')).toHaveLength(45)
    expect(document.querySelector('.pagination')).toBeNull()
    button('列表').click()
    await settle()
    expect(document.querySelectorAll('.armory-table tbody tr')).toHaveLength(40)
    button('下一页').click()
    await settle()
    expect(document.querySelectorAll('.armory-table tbody tr')).toHaveLength(5)
    button('背包').click()
    await settle()
    expect(document.querySelectorAll('.armory-tile')).toHaveLength(45)
    expect(document.querySelector('.pagination')).toBeNull()
    button('列表').click()
    await settle()
    expect(document.querySelectorAll('.armory-table tbody tr')).toHaveLength(5)
    inputSearch('Engulfing')
    await settle()
    expect(document.querySelectorAll('.armory-table tbody tr')).toHaveLength(40)
    expect(document.querySelector('.pagination')?.textContent).toContain('1 / 2')
  })

  it('opens all same-key copies despite filters and keeps refinement preview read-only', async () => {
    const { store } = await mountPage()
    inputSearch('Raiden')
    await settle()
    expect(document.querySelectorAll('.armory-tile')).toHaveLength(1)
    openTile()
    await vi.waitFor(() =>
      expect(document.querySelector('.armory-dialog')?.textContent).toContain('Synthetic rank 1'),
    )
    expect(document.querySelectorAll('.armory-copy-list > button')).toHaveLength(3)
    button('R5').click()
    await settle()
    expect(document.querySelector('.armory-dialog')?.textContent).toContain('Synthetic rank 5')
    expect(
      document.querySelectorAll('.armory-detail-owner .armory-refinement-marks .filled'),
    ).toHaveLength(1)
    expect(store.active!.inventory.weapons.every((copy) => copy.refinement < 5)).toBe(true)
    const spare = [
      ...document.querySelectorAll<HTMLButtonElement>('.armory-copy-list > button'),
    ].find((element) => element.textContent?.includes('R2'))!
    spare.click()
    await settle()
    expect(document.querySelector('.armory-dialog')?.textContent).toContain('Synthetic rank 2')
    expect(
      document.querySelectorAll('.armory-detail-owner .armory-refinement-marks .filled'),
    ).toHaveLength(2)
  })

  it('shows loading failures and retries the weapon description', async () => {
    vi.mocked(weaponDetail).mockRejectedValueOnce(new Error('Synthetic failure'))
    await mountPage()
    openTile()
    await vi.waitFor(() =>
      expect(document.querySelector('.armory-dialog [role="alert"]')?.textContent).toContain(
        '加载失败',
      ),
    )
    button('重试').click()
    await vi.waitFor(() =>
      expect(document.querySelector('.armory-dialog')?.textContent).toContain('Synthetic passive'),
    )
    expect(document.querySelector('.armory-dialog [role="alert"]')).toBeNull()
  })

  it('keeps weapon inspection read-only without an optimizer action', async () => {
    const { persist, router, store } = await mountPage()
    const originalConfig = JSON.stringify(store.data.config)
    openTile()
    await settle()
    const spare = [
      ...document.querySelectorAll<HTMLButtonElement>('.armory-copy-list > button'),
    ].find((element) => element.textContent?.includes('R2'))!
    spare.click()
    await settle()
    button('R5').click()
    await settle()
    expect(router.currentRoute.value.path).toBe('/weapons')
    expect(document.querySelector('.armory-dialog')?.textContent).not.toContain('用于配装')
    expect(persist).not.toHaveBeenCalled()
    expect(JSON.stringify(store.data.config)).toBe(originalConfig)
  })

  it('supports English and dismisses selected details when the snapshot changes', async () => {
    const { store } = await mountPage()
    locale.value = 'en'
    await settle()
    expect(document.getElementById('weapon-search')?.getAttribute('placeholder')).toBe(
      'Search weapons, types or wielders',
    )
    openTile()
    await settle()
    expect(document.querySelector('.armory-dialog h1')?.textContent).toContain(
      'Engulfing Lightning',
    )
    const next = createSnapshot(
      { weapons: [weapon({ key: 'DullBlade', level: 70, ascension: 4 })] },
      'synthetic-next.json',
    )
    store.data.snapshots.push(next)
    store.data.activeId = next.id
    await vi.waitFor(() => expect(document.querySelector('.armory-dialog')).toBeNull())
    expect(document.querySelectorAll('.armory-tile')).toHaveLength(1)
  })

  it('connects status, lock, level and refinement filters to the shared results', async () => {
    await mountPage()
    await chooseSelect('weapon-status', '已装备')
    expect(document.querySelectorAll('.armory-tile')).toHaveLength(1)
    await chooseSelect('weapon-lock', '已锁定')
    expect(document.querySelectorAll('.armory-tile')).toHaveLength(0)
    button('重置筛选').click()
    await settle()
    await chooseSelect('weapon-level', '满级')
    expect(document.querySelectorAll('.armory-tile')).toHaveLength(3)
    button('可精炼').click()
    await settle()
    expect(document.querySelectorAll('.armory-tile')).toHaveLength(1)
  })

  it('ignores a late description response after selecting another weapon', async () => {
    let finishFirst!: (value: ReturnType<typeof syntheticText>) => void
    vi.mocked(weaponDetail).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finishFirst = resolve
        }),
    )
    await mountPage()
    openTile()
    await vi.waitFor(() =>
      expect(document.querySelector('.armory-dialog [role="status"]')?.textContent).toContain(
        '正在加载',
      ),
    )
    button('关闭').click()
    await settle()
    const other = [...document.querySelectorAll<HTMLButtonElement>('.armory-tile')].find((tile) =>
      tile.title.includes('西风剑'),
    )!
    other.click()
    await vi.waitFor(() =>
      expect(document.querySelector('.armory-dialog')?.textContent).toContain('Synthetic passive'),
    )
    finishFirst({ ...syntheticText(), name: 'Outdated response' })
    await settle()
    expect(document.querySelector('.armory-dialog h1')?.textContent).toBe('西风剑')
    expect(document.querySelector('.armory-dialog')?.textContent).not.toContain('Outdated response')
  })

  it('leaves unknown weapon stats unavailable', async () => {
    await mountPage([weapon({ key: 'SyntheticUnknownWeapon' })])
    openTile()
    await settle()
    expect(document.querySelector('.armory-dialog')?.textContent).toContain('暂无此武器的基础数值')
    expect(document.querySelector('.armory-detail-stats dl')).toBeNull()
    expect(document.querySelector('.armory-dialog')?.textContent).not.toContain('用于配装')
  })

  it('does not truncate the grouped view after forty weapon types', async () => {
    await mountPage(
      Array.from({ length: 45 }, (_, index) => weapon({ key: `SyntheticWeapon${index}` })),
    )
    button('按武器').click()
    await settle()
    expect(document.querySelectorAll('.armory-group')).toHaveLength(45)
    expect(document.querySelector('.pagination')).toBeNull()
    button('列表').click()
    await settle()
    expect(document.querySelectorAll('.armory-table tbody tr')).toHaveLength(40)
    expect(document.querySelector('.pagination')?.textContent).toContain('1 / 2')
  })
})
