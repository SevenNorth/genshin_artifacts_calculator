// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, type App } from 'vue'
import { createPinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import SavedPage from '../src/pages/SavedPage.vue'
import { useWorkspace } from '../src/stores/workspace'
import { defaultConfig, type SavedBuild } from '../src/domain/types'
import { solve } from '../src/domain/solver'
import * as importModule from '../src/domain/import'
import { saveWorkspace } from '../src/storage/db'
import { gameName } from '../src/data/game'
import { inventoryFixture } from './fixtures'
import { setDetail, weaponDetail } from '../src/data/details'

vi.mock('../src/storage/db', () => ({ saveWorkspace: vi.fn().mockResolvedValue(undefined), loadWorkspace: vi.fn() }))
vi.mock('../src/data/details', () => ({ setDetail: vi.fn(), weaponDetail: vi.fn() }))
let app: App | undefined
afterEach(() => {
  app?.unmount()
  app = undefined
  document.body.innerHTML = ''
  vi.restoreAllMocks()
  vi.mocked(saveWorkspace).mockReset().mockResolvedValue(undefined)
  vi.mocked(setDetail).mockReset()
  vi.mocked(weaponDetail).mockReset()
})
async function settle() {
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
}
function savedFixture(id: number, key = 'RaidenShogun'): SavedBuild {
  const inventory = inventoryFixture(1)
  const config = { ...defaultConfig(), setMode: 'any' as const, characterKey: 'RaidenShogun', weaponId: 'w0' }
  return {
    id: `saved-${id}`, name: `收藏 ${id}`, savedAt: id, snapshotId: 'deleted-snapshot',
    character: { ...inventory.characters[0]!, key }, weapon: inventory.weapons[0]!,
    config: { ...config, characterKey: key }, artifacts: inventory.artifacts,
    result: solve(inventory, config).results[0]!,
  }
}
async function mountPage(saved: SavedBuild[]) {
  const pinia = createPinia()
  const store = useWorkspace(pinia)
  store.data.saved = saved
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: SavedPage }, { path: '/optimizer', component: { render: () => null } }] })
  await router.push('/')
  await router.isReady()
  const host = document.createElement('div')
  document.body.append(host)
  app = createApp({ render: () => h(SavedPage) })
  app.use(pinia).use(router).mount(host)
  await settle()
  return store
}
function button(label: string) {
  const result = [...document.querySelectorAll<HTMLButtonElement>('button')].find((node) => node.getAttribute('aria-label') === label || node.textContent?.trim() === label)
  expect(result, label).toBeDefined()
  return result!
}
async function selectCharacter(key: string) {
  button('按角色筛选收藏').click()
  await settle()
  const card = document.querySelector<HTMLButtonElement>(`[data-character-key="${key}"]`)!
  expect(card).not.toBeNull()
  card.click()
  await settle()
}

describe('saved builds page', () => {
  it('counts every saved build, ranks three characters and paginates without an active snapshot', async () => {
    await mountPage(Array.from({ length: 13 }, (_, index) => savedFixture(index, index < 7 ? 'RaidenShogun' : index < 10 ? 'Lisa' : index < 12 ? 'Kaeya' : 'Diluc')))
    expect(document.querySelector('.saved-total')?.textContent).toContain('13')
    const ranking = [...document.querySelectorAll('.saved-character-count')].map((node) => node.textContent)
    expect(ranking).toHaveLength(3)
    expect(ranking[0]).toContain(gameName('characters', 'RaidenShogun'))
    expect(ranking[1]).toContain(gameName('characters', 'Lisa'))
    expect(ranking[2]).toContain(gameName('characters', 'Kaeya'))
    expect(document.querySelectorAll('.saved-entry')).toHaveLength(10)
    button('下一页').click()
    await settle()
    expect(document.querySelectorAll('.saved-entry')).toHaveLength(3)
    await selectCharacter('Lisa')
    expect(document.querySelectorAll('.saved-entry')).toHaveLength(3)
    expect(document.querySelector('.pagination')?.textContent).toContain('1 / 1')
    expect(document.querySelector('.saved-total')?.textContent).toContain('13')
    button('清除筛选').click()
    await settle()
    expect(document.querySelectorAll('.saved-entry')).toHaveLength(10)
  })

  it('uses saved equipment for cards and GOOD export after current equipment changes', async () => {
    const saved = savedFixture(1)
    const download = vi.spyOn(importModule, 'downloadJson').mockImplementation(() => {})
    const store = await mountPage([saved])
    store.data.config.characterKey = 'Lisa'
    store.data.config.weaponId = 'different-weapon'
    await settle()
    expect(document.querySelectorAll('.artifact-card')).toHaveLength(5)
    expect(document.querySelector('.saved-weapon-card')?.textContent).toContain(gameName('weapons', saved.weapon!.key))
    expect(document.querySelector('.optimizer-save')).toBeNull()
    button('导出方案').click()
    expect(download).toHaveBeenCalledWith(expect.objectContaining({
      characters: [saved.character], weapons: [{ ...saved.weapon, location: saved.character.key }],
      artifacts: saved.artifacts.map((artifact) => ({ ...artifact, location: saved.character.key })),
    }), 'RaidenShogun-build-1.json')
  })

  it('restores failed deletions, preserves the filter and updates totals after a successful retry', async () => {
    const store = await mountPage([savedFixture(1), savedFixture(2, 'Lisa')])
    await selectCharacter('RaidenShogun')
    button('删除收藏 收藏 1').click()
    vi.mocked(saveWorkspace).mockRejectedValueOnce(new Error('disk unavailable'))
    button('确认删除').click()
    await settle()
    expect(store.data.saved).toHaveLength(2)
    expect(document.querySelector('.saved-entry input')?.getAttribute('id')).toBe('saved-saved-1')
    expect(document.querySelector('[role="alert"]')?.textContent).toContain('删除失败')
    button('确认删除').click()
    await settle()
    expect(store.data.saved).toHaveLength(1)
    expect(document.querySelector('.saved-total')?.textContent).toContain('1')
    expect(button('按角色筛选收藏').textContent).toContain('全部角色')
  })

  it('shows an empty state and a visible rename persistence error', async () => {
    const store = await mountPage([])
    expect(document.querySelector('.empty-state')?.textContent).toContain('去计算配装')
    store.data.saved.push({ ...savedFixture(1), weapon: null })
    await settle()
    expect(document.querySelector('.saved-weapon-card')?.textContent).toContain('未装备武器')
    vi.mocked(saveWorkspace).mockRejectedValueOnce(new Error('disk unavailable'))
    const input = document.querySelector<HTMLInputElement>('.saved-heading input')!
    input.value = '新的方案名称'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
    await settle()
    expect(document.querySelector('[role="alert"]')?.textContent).toContain('方案名称保存失败')
  })

  it('loads saved weapon details on hover and keeps refinement previews read-only', async () => {
    vi.mocked(weaponDetail).mockResolvedValue({
      name: '合成武器效果', refinements: Array.from({ length: 5 }, (_, index) => `合成精炼效果 ${index + 1}`), lore: '合成武器描述',
    })
    const saved = savedFixture(1)
    saved.weapon!.refinement = 3
    const store = await mountPage([saved])
    store.data.config.weaponId = 'different-weapon'
    const original = JSON.stringify(store.data.saved)
    expect(weaponDetail).not.toHaveBeenCalled()
    const card = document.querySelector<HTMLElement>('.saved-weapon-card')!
    card.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }))
    await vi.waitFor(() => expect(document.querySelector('.saved-weapon-details')?.textContent).toContain('合成精炼效果 3'))
    expect(weaponDetail).toHaveBeenCalledWith(saved.weapon!.key, 'zh-CN')
    expect(document.querySelector('.saved-weapon-details')?.textContent).toContain('合成武器描述')
    button('R5').click()
    await settle()
    expect(document.querySelector('.saved-weapon-details')?.textContent).toContain('合成精炼效果 5')
    expect(JSON.stringify(store.data.saved)).toBe(original)
    card.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await vi.waitFor(() => expect(document.querySelector('.saved-weapon-details')).toBeNull())
  })

  it('shows the hovered artifact set effects and the matching piece description on keyboard focus', async () => {
    vi.mocked(setDetail).mockResolvedValue({
      bonuses: [{ pieces: 2, description: '合成两件套效果' }, { pieces: 4, description: '合成四件套效果' }],
      lore: ['合成花描述', '合成羽描述', '合成沙描述', '合成杯描述', '合成冠描述'],
    })
    await mountPage([savedFixture(1)])
    expect(setDetail).not.toHaveBeenCalled()
    const cards = document.querySelectorAll<HTMLElement>('.artifact-card')
    cards[0]!.focus()
    await vi.waitFor(() => expect(document.querySelector('[role="tooltip"]')?.textContent).toContain('合成花描述'))
    expect(document.querySelector('[role="tooltip"]')?.textContent).toContain('合成两件套效果')
    expect(document.querySelector('[role="tooltip"]')?.textContent).toContain('合成四件套效果')
    expect(document.querySelector('[role="tooltip"] .armory-lore')?.textContent).toContain('合成花描述')
    expect(document.querySelector('[role="tooltip"]')?.textContent).not.toContain('生之花描述')
    cards[1]!.focus()
    await vi.waitFor(() => expect(document.querySelector('[role="tooltip"]')?.textContent).toContain('合成羽描述'))
    expect(document.querySelector('[role="tooltip"]')?.textContent).not.toContain('合成花描述')
    expect(setDetail).toHaveBeenCalledWith('EmblemOfSeveredFate', 'zh-CN')
    cards[1]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await vi.waitFor(() => expect(document.querySelector('[role="tooltip"]')).toBeNull())
  })

  it('shows hover loading failures and retries both detail types', async () => {
    vi.mocked(weaponDetail).mockRejectedValueOnce(new Error('synthetic failure')).mockResolvedValue({
      name: '合成武器效果', refinements: ['合成精炼效果'], lore: '合成武器描述',
    })
    vi.mocked(setDetail).mockRejectedValueOnce(new Error('synthetic set failure')).mockResolvedValue({
      bonuses: [{ pieces: 2, description: '合成两件套效果' }], lore: [],
    })
    await mountPage([savedFixture(1)])
    const weapon = document.querySelector<HTMLElement>('.saved-weapon-card')!
    weapon.focus()
    await vi.waitFor(() => expect(document.querySelector('.saved-weapon-details [role="alert"]')?.textContent).toContain('加载失败'))
    button('重试').click()
    await vi.waitFor(() => expect(document.querySelector('.saved-weapon-details')?.textContent).toContain('合成武器描述'))
    weapon.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await settle()
    document.querySelector<HTMLElement>('.artifact-card')!.focus()
    await vi.waitFor(() => expect(document.querySelector('[role="alert"]')?.textContent).toContain('synthetic set failure'))
    button('重试').click()
    await vi.waitFor(() => expect(document.querySelector('[role="tooltip"]')?.textContent).toContain('合成两件套效果'))
    expect(document.querySelector('[role="tooltip"] .armory-lore')).toBeNull()
  })

  it('does not offer weapon hover details for an unarmed saved build', async () => {
    await mountPage([{ ...savedFixture(1), weapon: null }])
    const card = document.querySelector<HTMLElement>('.saved-weapon-card')!
    expect(card.hasAttribute('tabindex')).toBe(false)
    card.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }))
    await new Promise((resolve) => setTimeout(resolve, 150))
    expect(document.querySelector('.saved-weapon-details')).toBeNull()
    expect(weaponDetail).not.toHaveBeenCalled()
  })
})
