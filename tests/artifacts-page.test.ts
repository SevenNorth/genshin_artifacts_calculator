// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, type App } from 'vue'
import { createPinia } from 'pinia'
import ArtifactsPage from '../src/pages/ArtifactsPage.vue'
import { useWorkspace } from '../src/stores/workspace'
import { createSnapshot } from '../src/domain/import'
import { locale } from '../src/i18n'
import { inventoryFixture } from './fixtures'
import type { Artifact } from '../src/domain/types'
import * as detailsModule from '../src/data/details'

let app: App | undefined
afterEach(async () => {
  app?.unmount()
  app = undefined
  await nextTick()
  document.body.innerHTML = ''
  locale.value = 'zh-CN'
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})
async function settle() {
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
}
async function mountPage(artifacts: readonly Artifact[] = inventoryFixture(2).artifacts) {
  const pinia = createPinia(),
    store = useWorkspace(pinia)
  const snapshot = createSnapshot({ ...inventoryFixture(1), artifacts }, 'synthetic-artifacts.json')
  store.data.snapshots = [snapshot]
  store.data.activeId = snapshot.id
  const persist = vi.spyOn(store, 'persist').mockResolvedValue()
  const host = document.createElement('div')
  document.body.append(host)
  app = createApp({ render: () => h(ArtifactsPage) })
  app.use(pinia).mount(host)
  await settle()
  return { store, persist }
}
function button(label: string) {
  const element = [...document.querySelectorAll<HTMLButtonElement>('button')].find(
    (item) => item.getAttribute('aria-label') === label || item.textContent?.trim() === label,
  )
  expect(element, `Missing button ${label}`).toBeDefined()
  return element!
}
async function switchView(label: string) {
  const element = [
    ...document.querySelectorAll<HTMLButtonElement>('.relic-view-toggle button'),
  ].find((item) => item.getAttribute('aria-label') === label)!
  element.click()
  await settle()
}
async function chooseSelect(id: string, label: string) {
  document
    .getElementById(id)!
    .dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
  await vi.waitFor(() =>
    expect(
      [...document.querySelectorAll('[role="option"]')].some(
        (item) => item.textContent?.trim() === label,
      ),
    ).toBe(true),
  )
  const option = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(
    (item) => item.textContent?.trim() === label,
  )!
  option.click()
  await settle()
}
function escape() {
  document.activeElement!.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
  )
}

describe('artifact filters and views', () => {
  it('shows supplied unactivated substats as muted rows without roll bars', async () => {
    const artifacts = inventoryFixture(1).artifacts
    artifacts[0]!.unactivatedSubstats = [{ key: 'atk', value: 19 }]
    await mountPage(artifacts)
    const hidden = document.querySelector('.relic-card-substats .artifact-unactivated-stat')!
    expect(hidden.textContent).toContain('攻击')
    expect(hidden.textContent).toContain('19')
    expect(hidden.getAttribute('title')).toContain('未激活')
    expect(hidden.querySelector('.roll-bars')).toBeNull()
    expect(document.querySelectorAll('.artifact-unactivated-stat')).toHaveLength(1)
  })
  it('retains advanced conditions after closing and shows only their category count on More', async () => {
    await mountPage()
    button('更多筛选条件').click()
    await vi.waitFor(() =>
      expect(document.querySelector('[data-slot="sheet-content"]')).not.toBeNull(),
    )
    document.querySelector<HTMLInputElement>('input[value="critDMG_"]')!.click()
    await settle()
    document.querySelector<HTMLInputElement>('input[value="enerRech_"]')!.click()
    await chooseSelect('artifact-level-min', '+16')
    button('完成').click()
    await vi.waitFor(() => expect(document.querySelector('[data-slot="sheet-content"]')).toBeNull())
    expect(document.querySelector('.relic-more-count')?.textContent).toBe('2')
    expect(document.querySelector('.relic-more-button')?.classList.contains('active')).toBe(true)
    expect(document.querySelector('.relic-toolbar')?.textContent).not.toContain('暴伤')
    button('更多筛选条件').click()
    await settle()
    expect(document.querySelector<HTMLInputElement>('input[value="critDMG_"]')!.checked).toBe(true)
    expect(document.querySelector<HTMLInputElement>('input[value="enerRech_"]')!.checked).toBe(true)
    expect(document.getElementById('artifact-level-min')?.textContent).toContain('+16')
  })

  it('clears advanced filters without clearing basic slots and keeps actions before More', async () => {
    await mountPage()
    button('生之花').click()
    await settle()
    button('更多筛选条件').click()
    await settle()
    document.querySelector<HTMLInputElement>('input[value="critDMG_"]')!.click()
    await chooseSelect('artifact-level-min', '+16')
    button('清空更多条件').click()
    button('完成').click()
    await vi.waitFor(() => expect(document.querySelector('[data-slot="sheet-content"]')).toBeNull())
    expect(document.querySelector('.relic-more-count')).toBeNull()
    expect(document.querySelector('.relic-more-button')?.classList.contains('active')).toBe(false)
    expect(button('生之花').getAttribute('aria-pressed')).toBe('true')
    expect(document.querySelectorAll('.relic-card-grid .relic-card')).toHaveLength(2)
    const actions = document.querySelector('.relic-toolbar-actions')!
    expect(actions.lastElementChild?.classList.contains('relic-more-button')).toBe(true)
    expect(actions.firstElementChild?.textContent).toBe('重置筛选')
  })

  it('closes an inner Select before the sheet and returns focus to More', async () => {
    await mountPage()
    const more = button('更多筛选条件')
    more.focus()
    more.click()
    await settle()
    document.querySelector<HTMLInputElement>('input[value="critDMG_"]')!.click()
    document
      .getElementById('artifact-lines')!
      .dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
      )
    await vi.waitFor(() => expect(document.querySelector('[role="listbox"]')).not.toBeNull())
    escape()
    await vi.waitFor(() => expect(document.querySelector('[role="listbox"]')).toBeNull())
    expect(document.querySelector('[data-slot="sheet-content"]')).not.toBeNull()
    escape()
    await vi.waitFor(() => expect(document.querySelector('[data-slot="sheet-content"]')).toBeNull())
    await vi.waitFor(() => expect(document.activeElement).toBe(more))
    expect(document.querySelector('.relic-more-count')?.textContent).toBe('1')
  })

  it('shares card/table pagination and shows all matching pieces in bag and set views', async () => {
    const first = inventoryFixture(1).artifacts[0]!
    await mountPage(
      Array.from({ length: 45 }, (_, index) => ({
        ...first,
        id: `fixture-${index}`,
        location: index % 2 ? '' : 'RaidenShogun',
      })),
    )
    expect(document.querySelectorAll('.relic-card-grid .relic-card')).toHaveLength(40)
    expect(document.querySelectorAll('.relic-card-grid .relic-card-owner')).toHaveLength(40)
    button('下一页').click()
    await settle()
    expect(document.querySelectorAll('.relic-card-grid .relic-card')).toHaveLength(5)
    await switchView('列表')
    expect(document.querySelectorAll('.relic-table tbody tr')).toHaveLength(5)
    await switchView('背包')
    expect(document.querySelectorAll('.relic-tile')).toHaveLength(45)
    expect(document.querySelector('.pagination')).toBeNull()
    await switchView('套装')
    expect(document.querySelectorAll('.relic-sets-table tbody tr')).toHaveLength(1)
    expect(document.querySelector('.relic-sets-table tbody tr')?.textContent).toContain('45')
  })

  it('supports external multi-select sets and owners without counting them as advanced filters', async () => {
    await mountPage()
    button('装备角色').click()
    await vi.waitFor(() => expect(document.querySelector('.relic-picker-panel')).not.toBeNull())
    document
      .querySelector<HTMLInputElement>('.relic-picker-options input[value="RaidenShogun"]')!
      .click()
    button('完成').click()
    await vi.waitFor(() => expect(document.querySelector('.relic-picker-panel')).toBeNull())
    expect(document.querySelector('.relic-more-count')).toBeNull()
    expect(document.querySelectorAll('.relic-card-grid .relic-card')).toHaveLength(5)
    const quick = document.querySelector<HTMLButtonElement>('.relic-set-shortcuts button')!
    expect(quick.closest('.relic-toolbar')).not.toBeNull()
    expect(
      document
        .querySelector('.relic-set-shortcuts')
        ?.previousElementSibling?.classList.contains('relic-set-divider'),
    ).toBe(true)
    quick.click()
    await settle()
    expect(quick.getAttribute('aria-pressed')).toBe('true')
    expect(document.querySelectorAll('.relic-card-grid .relic-card')).toHaveLength(5)
    button('套装').click()
    await settle()
    const options = document.querySelectorAll<HTMLInputElement>(
      '.relic-picker-options input[type="checkbox"]',
    )
    expect(options).toHaveLength(2)
    options.forEach((option) => {
      if (!option.checked) option.click()
    })
    await settle()
    expect([...options].every((option) => option.checked)).toBe(true)
  })

  it('clears selected sets from either entry while preserving the other filters', async () => {
    const { persist } = await mountPage()
    button('生之花').click()
    await settle()
    button('更多筛选条件').click()
    await settle()
    await chooseSelect('artifact-level-min', '+16')
    button('完成').click()
    await vi.waitFor(() => expect(document.querySelector('[data-slot="sheet-content"]')).toBeNull())

    button('装备角色').click()
    await settle()
    document
      .querySelector<HTMLInputElement>('.relic-picker-options input[value="RaidenShogun"]')!
      .click()
    button('完成').click()
    await vi.waitFor(() => expect(document.querySelector('.relic-picker-panel')).toBeNull())

    const quick = document.querySelector<HTMLButtonElement>('.relic-set-shortcuts button')!
    const name = quick.title
    quick.click()
    await settle()
    expect(document.querySelectorAll('.relic-selected-set')).toHaveLength(1)

    button('套装').click()
    await settle()
    const other = document.querySelector<HTMLInputElement>(
      '.relic-picker-options input[value="GladiatorsFinale"]',
    )!
    expect(other.checked).toBe(false)
    other.click()
    button('完成').click()
    await vi.waitFor(() => expect(document.querySelector('.relic-picker-panel')).toBeNull())
    expect(document.querySelectorAll('.relic-selected-set')).toHaveLength(2)

    button(`移除套装：${name}`).click()
    await settle()
    expect(document.querySelectorAll('.relic-selected-set')).toHaveLength(1)
    expect(quick.getAttribute('aria-pressed')).toBe('false')

    button('清除套装').click()
    await settle()
    expect(document.querySelector('.relic-selected-sets')).toBeNull()
    expect(document.querySelector('[aria-label="套装"] .relic-picker-count')).toBeNull()
    expect(button('生之花').getAttribute('aria-pressed')).toBe('true')
    expect(document.querySelector('.relic-more-count')?.textContent).toBe('1')
    expect(document.querySelector('[aria-label="装备角色"] .relic-picker-count')?.textContent).toBe(
      '1',
    )
    expect(document.querySelectorAll('.relic-card-grid .relic-card')).toHaveLength(1)
    expect(persist).not.toHaveBeenCalled()

    button('套装').click()
    await settle()
    expect(
      [...document.querySelectorAll<HTMLInputElement>('.relic-picker-options input')].every(
        (option) => !option.checked,
      ),
    ).toBe(true)
  })

  it('renders a large bag in cancellable batches when removing one or all selected sets', async () => {
    const frames = new Map<number, FrameRequestCallback>()
    let frameId = 0
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      frames.set(++frameId, callback)
      return frameId
    })
    vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id))
    const first = inventoryFixture(1).artifacts[0]!
    const { persist } = await mountPage(
      Array.from({ length: 2568 }, (_, index) => ({
        ...first,
        id: `synthetic-${index}`,
        setKey: index % 2 ? 'GladiatorsFinale' : 'EmblemOfSeveredFate',
      })),
    )
    await switchView('背包')
    expect(document.querySelectorAll('.relic-tile')).toHaveLength(80)
    expect(frames.size).toBe(1)

    const quick = document.querySelector<HTMLButtonElement>('.relic-set-shortcuts button')!
    const name = quick.title
    quick.click()
    await settle()
    expect(frames.size).toBe(1)
    button(`移除套装：${name}`).click()
    await settle()
    expect(document.querySelector('.relic-selected-sets')).toBeNull()
    expect(document.querySelectorAll('.relic-tile')).toHaveLength(80)
    expect(frames.size).toBe(1)

    for (const shortcut of document.querySelectorAll<HTMLButtonElement>(
      '.relic-set-shortcuts button',
    )) shortcut.click()
    await settle()
    expect(document.querySelectorAll('.relic-selected-set')).toHaveLength(2)
    button('清除套装').click()
    await settle()
    expect(document.querySelector('.relic-selected-sets')).toBeNull()
    expect(document.querySelectorAll('.relic-tile')).toHaveLength(80)
    expect(document.querySelector('.relic-bag')?.getAttribute('aria-busy')).toBe('true')
    expect(document.querySelector('.relic-bag h2')?.textContent).toContain('2568')

    for (let count = 0; frames.size && count < 40; count++) {
      const pending = [...frames.values()]
      frames.clear()
      pending.forEach((callback) => callback(0))
      await settle()
    }
    expect(document.querySelectorAll('.relic-tile')).toHaveLength(2568)
    expect(document.querySelector('.relic-bag')?.getAttribute('aria-busy')).toBe('false')
    expect(document.querySelector('.relic-bag [role="status"]')).toBeNull()
    expect(frames.size).toBe(0)
    expect(persist).not.toHaveBeenCalled()

    quick.click()
    await settle()
    expect(frames.size).toBe(1)
    await switchView('卡片')
    expect(frames.size).toBe(0)
  }, 20000)

  it('opens set-slot summaries and shows piece lore below the set name only in the detail card', async () => {
    const load = vi.spyOn(detailsModule, 'setDetail').mockResolvedValue({
      bonuses: [], lore: ['合成花描述', '合成羽描述', '合成沙描述', '合成杯描述', '合成冠描述'],
    })
    const { persist } = await mountPage(inventoryFixture(1).artifacts)
    expect(load).not.toHaveBeenCalled()
    expect(document.querySelector('.relic-card-grid .relic-detail-description')).toBeNull()
    const opener = document.querySelector<HTMLButtonElement>('.relic-card-open')!
    opener.focus()
    opener.click()
    await vi.waitFor(() => expect(document.querySelector('.relic-detail-dialog')).not.toBeNull())
    expect(document.querySelectorAll('.relic-detail-metrics > div')).toHaveLength(4)
    expect(document.querySelectorAll('.relic-roll-details li')).toHaveLength(3)
    expect(document.querySelector('.relic-roll-details')?.textContent).toMatch(/\d+\.\d{2}%/)
    await vi.waitFor(() => expect(document.querySelector('.relic-detail-description')?.textContent).toContain('合成花描述'))
    const description = document.querySelector('.relic-detail-description')!
    expect(description.classList.contains('armory-lore')).toBe(true)
    expect(description.previousElementSibling?.classList.contains('relic-card-set')).toBe(true)
    expect(description.nextElementSibling?.classList.contains('relic-card-owner')).toBe(true)
    const title = document.querySelector('.relic-detail-header h1')?.textContent
    button('下一件圣遗物').click()
    await settle()
    expect(document.querySelector('.relic-detail-header h1')?.textContent).not.toBe(title)
    expect(document.querySelector('.relic-detail-description')?.textContent).toContain('合成羽描述')
    button('关闭').click()
    await vi.waitFor(() => expect(document.querySelector('.relic-detail-dialog')).toBeNull())
    await vi.waitFor(() => expect(document.activeElement).toBe(opener))
    expect(persist).not.toHaveBeenCalled()
    await switchView('套装')
    document.querySelector<HTMLButtonElement>('.relic-set-slot')!.click()
    await settle()
    expect(document.querySelectorAll('.relic-tile')).toHaveLength(1)
    expect(button('生之花').getAttribute('aria-pressed')).toBe('true')
  })

  it('shows an artifact description error, supports retry and omits missing lore', async () => {
    const load = vi.spyOn(detailsModule, 'setDetail')
      .mockRejectedValueOnce(new Error('synthetic description failure'))
      .mockResolvedValue({ bonuses: [], lore: [] })
    await mountPage(inventoryFixture(1).artifacts)
    document.querySelector<HTMLButtonElement>('.relic-card-open')!.click()
    await vi.waitFor(() => expect(document.querySelector('.relic-detail-dialog [role="alert"]')?.textContent).toContain('圣遗物描述加载失败'))
    button('重试').click()
    await vi.waitFor(() => expect(load).toHaveBeenCalledTimes(2))
    await settle()
    expect(document.querySelector('.relic-detail-description')).toBeNull()
  })

  it('ignores an older description request after navigating to another set', async () => {
    let resolveFirst!: (value: Awaited<ReturnType<typeof detailsModule.setDetail>>) => void
    const first = new Promise<Awaited<ReturnType<typeof detailsModule.setDetail>>>((resolve) => { resolveFirst = resolve })
    vi.spyOn(detailsModule, 'setDetail').mockImplementation((key) => key === 'EmblemOfSeveredFate'
      ? first : Promise.resolve({ bonuses: [], lore: ['', '当前羽描述'] }))
    const artifacts = inventoryFixture(1).artifacts.slice(0, 2)
    artifacts[1]!.setKey = 'GladiatorsFinale'
    await mountPage(artifacts)
    document.querySelector<HTMLButtonElement>('.relic-card-open')!.click()
    await vi.waitFor(() => expect(document.querySelector('.relic-detail-dialog [role="status"]')).not.toBeNull())
    button('下一件圣遗物').click()
    await vi.waitFor(() => expect(document.querySelector('.relic-detail-description')?.textContent).toContain('当前羽描述'))
    resolveFirst({ bonuses: [], lore: ['过期花描述', '过期羽描述'] })
    await settle()
    expect(document.querySelector('.relic-detail-description')?.textContent).toContain('当前羽描述')
    expect(document.querySelector('.relic-detail-description')?.textContent).not.toContain('过期')
  })

  it('closes the sheet on snapshot changes and supports English controls', async () => {
    const { store } = await mountPage()
    locale.value = 'en'
    await settle()
    button('More filters').click()
    await settle()
    expect(document.querySelector('[data-slot="sheet-title"]')?.textContent).toBe('More filters')
    const next = createSnapshot(inventoryFixture(1), 'synthetic-next.json')
    store.data.snapshots.push(next)
    store.data.activeId = next.id
    await vi.waitFor(() => expect(document.querySelector('[data-slot="sheet-content"]')).toBeNull())
    expect(document.querySelectorAll('.relic-card-grid .relic-card')).toHaveLength(5)
  })
})
