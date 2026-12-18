// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, type App } from 'vue'
import { createPinia } from 'pinia'
import OptimizerPage from '../src/pages/OptimizerPage.vue'
import { useWorkspace } from '../src/stores/workspace'
import { createSnapshot } from '../src/domain/import'
import * as importModule from '../src/domain/import'
import { solve } from '../src/domain/solver'
import {
  defaultConfig,
  type SearchConfig,
  type SearchReport,
  type Inventory,
} from '../src/domain/types'
import { inventoryFixture } from './fixtures'
import { gameName, panel, formatMetric } from '../src/data/game'
import { toast } from 'vue-sonner'
import { saveWorkspace } from '../src/storage/db'

vi.mock('vue-sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

vi.mock('../src/storage/db', () => ({
  saveWorkspace: vi.fn().mockResolvedValue(undefined),
  loadWorkspace: vi.fn(),
}))
class SearchWorker {
  static instances: SearchWorker[] = []
  onmessage?: (event: MessageEvent) => void
  onerror?: () => void
  terminate = vi.fn()
  postMessage = vi.fn<(data: { inventory: Inventory; config: SearchConfig }) => void>()
  constructor() {
    SearchWorker.instances.push(this)
  }
  send(type: 'progress' | 'done', report: SearchReport) {
    this.onmessage?.({ data: { type, report } } as MessageEvent)
  }
}
let app: App | undefined
afterEach(() => {
  app?.unmount()
  app = undefined
  document.body.innerHTML = ''
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  SearchWorker.instances = []
  vi.mocked(toast.success).mockClear()
  vi.mocked(toast.error).mockClear()
  vi.mocked(saveWorkspace).mockReset().mockResolvedValue(undefined)
})
async function settle() {
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
}
async function mountPage() {
  vi.stubGlobal('Worker', SearchWorker)
  const pinia = createPinia()
  const store = useWorkspace(pinia)
  const inventory = inventoryFixture(2)
  inventory.weapons.push({ ...inventory.weapons[0]!, id: 'second', key: 'TheCatch', refinement: 5 })
  const snapshot = createSnapshot(inventory, 'synthetic-optimizer.json')
  store.data.snapshots = [snapshot]
  store.data.activeId = snapshot.id
  store.data.config = {
    ...defaultConfig(),
    setMode: 'any',
    characterKey: 'RaidenShogun',
    weaponId: snapshot.inventory.weapons[0]!.id,
  }
  const host = document.createElement('div')
  document.body.append(host)
  app = createApp({ render: () => h(OptimizerPage) })
  app.use(pinia).mount(host)
  await settle()
  return { store, snapshot }
}
function button(label: string) {
  const element = [...document.querySelectorAll<HTMLButtonElement>('button')].find(
    (b) => b.textContent?.trim() === label,
  )
  expect(element, `Missing ${label}`).toBeDefined()
  return element!
}
async function run() {
  document
    .querySelector('form')!
    .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  await settle()
  return SearchWorker.instances.at(-1)!
}
async function chooseSelect(id: string, text: string) {
  document
    .getElementById(id)!
    .dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
  await vi.waitFor(() =>
    expect(
      [...document.querySelectorAll('[role="option"]')].some((o) => o.textContent?.trim() === text),
    ).toBe(true),
  )
  const option = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(
    (o) => o.textContent?.trim() === text,
  )!
  option.click()
  await settle()
}
describe('optimizer configuration and search lifecycle', () => {
  it('locks result equipment without a report or during search and opens the character picker on validation errors', async () => {
    const { store } = await mountPage()
    button('计算结果').click()
    await settle()
    expect(
      [...document.querySelectorAll<HTMLButtonElement>('.optimizer-quick-trigger')].every(
        (button) => button.disabled,
      ),
    ).toBe(true)
    expect(document.querySelector('#preview-weapon')).toBeNull()
    button('配置条件').click()
    await settle()
    store.data.config.characterKey = ''
    store.data.config.weaponId = ''
    await run()
    expect(SearchWorker.instances).toHaveLength(0)
    await vi.waitFor(() =>
      expect(
        document.querySelector('.optimizer-equipment-popover [data-character-key="RaidenShogun"]'),
      ).not.toBeNull(),
    )
    document
      .querySelector<HTMLButtonElement>(
        '.optimizer-equipment-popover [data-character-key="RaidenShogun"]',
      )!
      .click()
    await settle()
    const worker = await run()
    expect(worker).toBeDefined()
    expect(
      [...document.querySelectorAll<HTMLButtonElement>('.optimizer-quick-trigger')].every(
        (button) => button.disabled,
      ),
    ).toBe(true)
    button('停止搜索').click()
    await settle()
    expect(
      document.querySelectorAll<HTMLButtonElement>('.optimizer-quick-trigger')[1]!.disabled,
    ).toBe(true)
  })
  it('locks report equipment independently of edited configuration and recalculates using configuration', async () => {
    const { store, snapshot } = await mountPage()
    store.data.snapshots[0]!.inventory.characters.push({
      ...snapshot.inventory.characters[0]!,
      key: 'Lisa',
    })
    await settle()
    const worker = await run()
    const payload = worker.postMessage.mock.calls[0]![0]
    worker.send('done', solve(payload.inventory, payload.config))
    await settle()
    const reportOrder = () =>
      [...document.querySelectorAll<HTMLElement>('.optimizer-result-row')].map(
        (row) => row.dataset.resultIds,
      )
    const originalOrder = reportOrder()
    expect(document.querySelector<HTMLButtonElement>('.optimizer-quick-trigger')!.disabled).toBe(
      true,
    )
    const reportWeapon = snapshot.inventory.weapons[0]!
    expect(document.querySelectorAll<HTMLButtonElement>('.optimizer-quick-trigger')[1]!.disabled).toBe(true)
    button('配置条件').click()
    await settle()
    expect(
      document.querySelectorAll<HTMLButtonElement>('.optimizer-quick-trigger')[1]!.textContent,
    ).toContain(gameName('weapons', snapshot.inventory.weapons[0]!.key))
    document.querySelector<HTMLButtonElement>('.optimizer-quick-trigger')!.click()
    await vi.waitFor(() =>
      expect(
        document.querySelector('.optimizer-equipment-popover [data-character-key="Lisa"]'),
      ).not.toBeNull(),
    )
    document
      .querySelector<HTMLButtonElement>('.optimizer-equipment-popover [data-character-key="Lisa"]')!
      .click()
    await settle()
    expect(store.data.config.characterKey).toBe('Lisa')
    expect(store.data.config.weaponId).toBe('')
    store.data.snapshots[0]!.inventory.weapons.push({
      ...snapshot.inventory.weapons[0]!,
      id: 'new-inventory-weapon',
    })
    document.querySelectorAll<HTMLButtonElement>('.optimizer-view-tabs button')[1]!.click()
    await settle()
    const triggers = document.querySelectorAll<HTMLButtonElement>('.optimizer-quick-trigger')
    expect(triggers[0]!.getAttribute('aria-label')).toContain(
      gameName('characters', 'RaidenShogun'),
    )
    expect(triggers[0]!.disabled).toBe(true)
    expect(triggers[1]!.textContent).toContain(gameName('weapons', reportWeapon.key))
    expect(triggers[1]!.disabled).toBe(true)
    triggers[1]!.click()
    await settle()
    expect(document.querySelector('.optimizer-equipment-popover')).toBeNull()
    expect(document.querySelector('.optimizer-restore-weapon')).toBeNull()
    expect(store.data.config.characterKey).toBe('Lisa')
    expect(store.data.config.weaponId).toBe('')
    expect(reportOrder()).toEqual(originalOrder)
    button('重新计算').click()
    await settle()
    expect(SearchWorker.instances).toHaveLength(2)
    expect(SearchWorker.instances[1]!.postMessage.mock.calls[0]![0].config).toMatchObject({
      characterKey: 'Lisa',
      weaponId: '',
    })
  })
  it('switches equipment from toolbar popovers with all configuration controls visible', async () => {
    const { store } = await mountPage()
    const inventory = store.data.snapshots[0]!.inventory
    inventory.characters.push({ ...inventory.characters[0]!, key: 'Kaeya' })
    inventory.weapons.push({
      ...inventory.weapons[0]!,
      id: 'sword',
      key: 'PrototypeRancour',
      location: 'Kaeya',
    })
    await settle()
    const trigger = document.querySelector<HTMLButtonElement>('.optimizer-quick-trigger')!
    expect(trigger.getAttribute('aria-label')).toContain(gameName('characters', 'RaidenShogun'))
    trigger.click()
    await vi.waitFor(() =>
      expect(document.querySelector('.optimizer-equipment-popover')).not.toBeNull(),
    )
    let popup = document.querySelector('.optimizer-equipment-popover')!
    expect(popup.querySelector('[aria-label="角色卡片"]')).not.toBeNull()
    expect(popup.querySelector('[aria-label="武器卡片"]')).toBeNull()
    expect(document.querySelector('#optimizer-character-sort')).toBeNull()
    expect(popup.querySelector('#optimizer-quick-character-sort')).not.toBeNull()
    popup.querySelector<HTMLButtonElement>(`[title="${gameName('elements', 'cryo')}"]`)!.click()
    await settle()
    expect(popup.querySelectorAll('[data-character-key]')).toHaveLength(1)
    popup.querySelector<HTMLButtonElement>('[data-character-key="Kaeya"]')!.click()
    await vi.waitFor(() =>
      expect(document.querySelector('.optimizer-equipment-popover')).toBeNull(),
    )
    expect(store.data.config.characterKey).toBe('Kaeya')
    expect(store.data.config.weaponId).toBe('sword')
    expect(document.querySelector('.optimizer-steps')).toBeNull()
    expect(
      document.querySelector('.optimizer-panel-comparison [data-metric="cryo"]'),
    ).not.toBeNull()
    const weaponTrigger = document.querySelectorAll<HTMLButtonElement>(
      '.optimizer-quick-trigger',
    )[1]!
    expect(weaponTrigger.getAttribute('aria-label')).toContain(
      gameName('weapons', 'PrototypeRancour'),
    )
    weaponTrigger.click()
    await vi.waitFor(() =>
      expect(
        document.querySelector('.optimizer-equipment-popover [aria-label="武器卡片"]'),
      ).not.toBeNull(),
    )
    popup = document.querySelector('.optimizer-equipment-popover')!
    expect(popup.querySelector('[aria-label="角色卡片"]')).toBeNull()
    expect(
      [...popup.querySelectorAll<HTMLElement>('[data-weapon-id]')].map(
        (card) => card.dataset.weaponId,
      ),
    ).toEqual(['sword'])
    popup.querySelector<HTMLButtonElement>('[aria-label="不装备武器"]')!.click()
    await vi.waitFor(() =>
      expect(document.querySelector('.optimizer-equipment-popover')).toBeNull(),
    )
    expect(store.data.config.weaponId).toBe('')
    expect(weaponTrigger.textContent).toContain('不装备武器')
    expect(SearchWorker.instances).toHaveLength(0)
  })
  it('stops an active search when a weapon is changed in the toolbar and closes the picker on snapshot changes', async () => {
    const { store, snapshot } = await mountPage()
    const weaponId = snapshot.inventory.weapons[1]!.id
    const worker = await run()
    worker.send('progress', solve(snapshot.inventory, store.data.config))
    await settle()
    button('配置条件').click()
    await settle()
    document.querySelectorAll<HTMLButtonElement>('.optimizer-quick-trigger')[1]!.click()
    await vi.waitFor(() =>
      expect(
        document.querySelector(`.optimizer-equipment-popover [data-weapon-id="${weaponId}"]`),
      ).not.toBeNull(),
    )
    document
      .querySelector<HTMLButtonElement>(
        `.optimizer-equipment-popover [data-weapon-id="${weaponId}"]`,
      )!
      .click()
    await settle()
    expect(store.data.config.weaponId).toBe(weaponId)
    expect(worker.terminate).toHaveBeenCalledOnce()
    expect(document.querySelector('.banner.warning')?.textContent).toContain('搜索已停止')
    expect(SearchWorker.instances).toHaveLength(1)
    document.querySelector<HTMLButtonElement>('.optimizer-quick-trigger')!.click()
    await vi.waitFor(() =>
      expect(document.querySelector('.optimizer-equipment-popover')).not.toBeNull(),
    )
    const nextSnapshot = createSnapshot(inventoryFixture(1), 'synthetic-next.json')
    store.data.snapshots.push(nextSnapshot)
    store.data.activeId = nextSnapshot.id
    await vi.waitFor(() =>
      expect(document.querySelector('.optimizer-equipment-popover')).toBeNull(),
    )
  })
  it('only offers four and five star artifacts and excludes legacy low rarities from candidate counts', async () => {
    const { store } = await mountPage()
    await settle()
    expect(
      [...document.querySelectorAll('.optimizer-inventory-range .rarity-options label')].map(
        (label) => label.textContent?.replace(/\s/g, ''),
      ),
    ).toEqual(['5★', '4★'])
    const flower = document.querySelector('.optimizer-candidate-counts [data-slot="flower"] b')!
    const count = flower.textContent
    const inventory = store.data.snapshots[0]!.inventory
    inventory.artifacts.push({ ...inventory.artifacts[0]!, id: 'low-rarity', rarity: 3, level: 0 })
    store.data.config.rarities = [1, 2, 3, 4, 5]
    await settle()
    expect(flower.textContent).toBe(count)
    store.data.config.rarities = [3]
    await run()
    expect(SearchWorker.instances).toHaveLength(0)
    expect(document.querySelector('[role="alert"]')?.textContent).toContain('请至少选择四星或五星')
  })
  it('compares the character and weapon panel with editable target ranges using number fields', async () => {
    const { store, snapshot } = await mountPage()
    await settle()
    const expected = panel(snapshot.inventory.characters[0]!, snapshot.inventory.weapons[0]!, [])
    const comparison = document.querySelector('.optimizer-panel-comparison')!
    expect(comparison.querySelector('[data-metric="atk"] td')?.textContent).toBe(
      formatMetric('atk', expected.atk),
    )
    expect(comparison.querySelectorAll('tbody th')).toHaveLength(7)
    expect(comparison.textContent).toContain('雷伤加成')
    expect(comparison.textContent).not.toContain('火伤加成')
    expect(comparison.textContent).toContain('70.0% ～ 90.0%')
    const input = document.querySelector<HTMLInputElement>('[aria-label="暴击率下限"]')!
    expect(input.getAttribute('role')).toBe('spinbutton')
    input.value = '75.5'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('blur'))
    await settle()
    expect(store.data.config.targets[0]!.min).toBe(75.5)
    expect(comparison.textContent).toContain('75.5% ～ 90.0%')
    input.value = ''
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('blur'))
    await settle()
    expect(store.data.config.targets[0]!.min).toBeNull()
    expect(comparison.textContent).toContain('≤ 90.0%')
    store.data.config.targets[0]!.max = null
    store.data.config.targets.push({ key: 'atk', min: 2000, max: null })
    store.data.config.weaponId = ''
    await settle()
    expect(comparison.textContent).toContain('≥ 2,000')
    expect(comparison.querySelector('[data-metric="atk"] td')?.textContent).toBe(
      formatMetric('atk', panel(snapshot.inventory.characters[0]!, null, []).atk),
    )
    const level = document.querySelector<HTMLElement>('[role="slider"][aria-label="最低等级"]')!
    const maximum = document.querySelector<HTMLElement>('[role="slider"][aria-label="最高等级"]')!
    expect(level.getAttribute('aria-valuemin')).toBe('0')
    expect(maximum.getAttribute('aria-valuemax')).toBe('20')
    maximum.focus()
    for (let i = 0; i < 2; i++) {
      maximum.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'PageDown', bubbles: true, cancelable: true }),
      )
      await settle()
    }
    expect([store.data.config.minLevel, store.data.config.maxLevel]).toEqual([0, 0])
    maximum.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true }),
    )
    await settle()
    expect(store.data.config.maxLevel).toBe(20)
    level.focus()
    level.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }),
    )
    await settle()
    expect(store.data.config.minLevel).toBe(1)
    maximum.focus()
    maximum.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }),
    )
    await settle()
    expect(store.data.config.maxLevel).toBe(19)
    expect(level.getAttribute('aria-valuenow')).toBe('1')
    expect(maximum.getAttribute('aria-valuenow')).toBe('19')
    expect(
      document.querySelector('.optimizer-candidate-counts [data-slot="flower"] b')?.textContent,
    ).toBe('0')
  })
  it('caps new conditions at five and blocks legacy configurations with extra conditions without discarding them', async () => {
    const { store } = await mountPage()
    await settle()
    for (let i = 0; i < 3; i++) {
      button('添加属性目标').click()
      await settle()
    }
    expect(store.data.config.targets).toHaveLength(5)
    expect(button('已达 5 条上限').disabled).toBe(true)
    store.data.config.targets.push({ key: 'healing', min: 10, max: null })
    await run()
    expect(SearchWorker.instances).toHaveLength(0)
    expect(store.data.config.targets).toHaveLength(6)
    expect(document.querySelector('[role="alert"]')?.textContent).toContain('最多同时设置 5 条')
    document.querySelector<HTMLButtonElement>('[aria-label="删除治疗加成目标"]')!.click()
    await settle()
    await run()
    expect(SearchWorker.instances).toHaveLength(1)
  })
  it('orders set modes with loose pieces last and resets only the chosen main-stat slot', async () => {
    const { store } = await mountPage()
    await settle()
    expect(
      [...document.querySelectorAll('.optimizer-condition-panel .segmented label')].map((item) =>
        item.textContent?.trim(),
      ),
    ).toEqual(['四件套', '2 + 2', '散件'])
    store.data.config.setMode = 'twoTwo'
    await settle()
    expect(
      document.querySelectorAll('.optimizer-set-selections.paired .optimizer-set-trigger'),
    ).toHaveLength(2)
    expect(document.getElementById('set-a')?.textContent?.trim()).toBe('选择第一套')
    expect(document.getElementById('set-b')?.textContent?.trim()).toBe('选择第二套')
    store.data.config.setA = 'EmblemOfSeveredFate'
    store.data.config.setB = 'GladiatorsFinale'
    await settle()
    expect(document.getElementById('set-a')?.textContent?.trim()).toBe(
      gameName('sets', 'EmblemOfSeveredFate'),
    )
    expect(document.getElementById('set-b')?.textContent?.trim()).toBe(
      gameName('sets', 'GladiatorsFinale'),
    )
    store.data.config.mains.goblet = ['electro_dmg_']
    const sands = document.querySelector('[data-main-slot="sands"]')!
    const attack = [...sands.querySelectorAll<HTMLButtonElement>('.optimizer-main-stat-chip')].find(
      (item) => item.textContent?.trim() === '攻击力百分比',
    )!
    expect(attack).toBeDefined()
    attack.click()
    await settle()
    expect(store.data.config.mains.sands).toEqual(['atk_'])
    expect(sands.textContent).toContain('已选 1 项')
    document.querySelector<HTMLButtonElement>('[aria-label="重置时之沙主词条"]')!.click()
    await settle()
    expect(store.data.config.mains.sands).toEqual([])
    expect(store.data.config.mains.goblet).toEqual(['electro_dmg_'])
    expect(sands.textContent).toContain('不限')
  })
  it('shows three condition panels directly without steps and keeps candidate counts live', async () => {
    const { store } = await mountPage()
    expect(document.querySelector('.optimizer-steps')).toBeNull()
    await settle()
    expect(
      document.querySelector<HTMLElement>('.optimizer-condition-columns')?.style.display,
    ).not.toBe('none')
    expect(document.querySelectorAll('.optimizer-condition-panel')).toHaveLength(3)
    const panels = document.querySelectorAll('.optimizer-condition-panel')
    const inventory = panels[2]!.querySelector('[data-config-group="3"]')!
    expect(inventory).not.toBeNull()
    expect(panels[1]!.getAttribute('data-config-group')).toBe('2')
    expect(panels[1]!.querySelector('[data-config-group="3"]')).toBeNull()
    expect(panels[1]!.querySelector('.optimizer-panel-comparison')).toBeNull()
    expect(panels[2]!.querySelector('.optimizer-panel-comparison')).not.toBeNull()
    expect(
      inventory.compareDocumentPosition(panels[2]!.querySelector('.optimizer-reference-panel')!) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(document.querySelector('.optimizer-step-actions')).toBeNull()
    expect(document.querySelector('.optimizer-equipment-step')).toBeNull()
    expect(document.querySelector('[data-config-group="2"] #search-sort')).not.toBeNull()
    expect(document.querySelector('[data-config-group="2"] .checkbox-line')).not.toBeNull()
    expect(
      document.querySelector('[data-config-group="3"] .optimizer-candidate-counts'),
    ).not.toBeNull()
    store.data.config.mains.goblet = ['hp_']
    await settle()
    const goblet = document.querySelector('.optimizer-candidate-counts [data-slot="goblet"]')!
    expect(goblet.querySelector('b')?.textContent).toBe('0')
    expect(goblet.classList.contains('empty')).toBe(true)
    expect(document.querySelector('.optimizer-empty-candidates')).toBeNull()
    store.data.config.mains.goblet = []
    await settle()
    expect(goblet.classList.contains('empty')).toBe(false)
    const nearOption = document.querySelector<HTMLLabelElement>('.optimizer-near-option')!
    expect(nearOption.hasAttribute('title')).toBe(false)
    expect(nearOption.querySelector('#optimizer-near-description')?.textContent).toContain(
      '相对缺口之和',
    )
    nearOption.click()
    await settle()
    expect(store.data.config.includeNear).toBe(false)
  })

  it('edits target count with a number field and blocks starting with an empty value', async () => {
    const { store } = await mountPage()
    const input = document.querySelector<HTMLInputElement>('.optimizer-count-input')!
    expect(input.getAttribute('role')).toBe('spinbutton')
    const count = document.querySelector('.optimizer-count-field')!
    const reset = document.querySelector('.optimizer-reset')!
    expect(count.compareDocumentPosition(reset) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }),
    )
    await settle()
    expect(store.data.config.count).toBe(11)
    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true }),
    )
    await settle()
    expect(store.data.config.count).toBe(100)
    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Home', bubbles: true, cancelable: true }),
    )
    await settle()
    expect(store.data.config.count).toBe(1)
    input.value = ''
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('blur'))
    await settle()
    button('开始计算').click()
    await settle()
    expect(SearchWorker.instances).toHaveLength(0)
    expect(document.querySelector('[role="alert"]')?.textContent).toContain('请输入目标方案数量')
    input.value = '7'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('blur'))
    await settle()
    button('开始计算').click()
    await settle()
    expect(SearchWorker.instances.at(-1)!.postMessage.mock.calls[0]![0].config.count).toBe(7)
    expect(input.disabled).toBe(true)
  })
  it('starts from the top toolbar without a configuration summary or search settings popup', async () => {
    await mountPage()
    expect(document.querySelector('#optimizer-equipment-title')).toBeNull()
    expect(document.querySelector('.optimizer-run-footer')).toBeNull()
    expect(document.querySelector('.optimizer-step-actions')).toBeNull()
    expect(document.querySelector('.optimizer-condition-summary')).toBeNull()
    expect(document.querySelector('.optimizer-summary-panel')).toBeNull()
    expect(document.querySelector('[aria-label="搜索设置"]')).toBeNull()
    const submit = document.querySelector<HTMLButtonElement>(
      '.optimizer-toolbar button[type="submit"]',
    )!
    expect(submit.form).toBe(document.querySelector('#optimizer-config-form'))
    submit.click()
    await settle()
    expect(SearchWorker.instances).toHaveLength(1)
  })
  it('shares validation and reset with the toolbar and replaces the primary action while searching', async () => {
    const { store } = await mountPage()
    store.data.config.minLevel = 21
    await settle()
    button('开始计算').click()
    await settle()
    expect(SearchWorker.instances).toHaveLength(0)
    expect(document.querySelector('[role="alert"]')?.textContent).toContain('等级范围')
    button('重置').click()
    await settle()
    expect(store.data.config.minLevel).toBe(0)
    expect(store.data.config.setMode).toBe('four')
    expect(store.data.config.setA).toBe('')
    expect(document.querySelector('[role="alert"]')).toBeNull()
    expect(document.querySelector('.optimizer-steps')).toBeNull()
    store.data.config.setA = 'EmblemOfSeveredFate'
    await settle()
    button('开始计算').click()
    await settle()
    const worker = SearchWorker.instances[0]!
    expect(worker).toBeDefined()
    expect(document.querySelector('.optimizer-toolbar button[type="submit"]')).toBeNull()
    expect(
      document.querySelector<HTMLButtonElement>('.optimizer-toolbar .optimizer-reset')?.disabled,
    ).toBeUndefined()
    button('配置条件').click()
    await settle()
    expect(
      document.querySelector<HTMLButtonElement>('.optimizer-toolbar .optimizer-reset')?.disabled,
    ).toBe(true)
    expect(worker.terminate).not.toHaveBeenCalled()
    document.querySelector<HTMLButtonElement>('.optimizer-toolbar .optimizer-stop')!.click()
    await settle()
    expect(worker.terminate).toHaveBeenCalledOnce()
    expect(
      document.querySelector('.optimizer-toolbar button[type="submit"]')?.textContent,
    ).toContain('重新计算')
  })
  it('preserves form inputs across views and validates conditions before starting a worker', async () => {
    const { store } = await mountPage()
    await settle()
    const input = document.getElementById('min-0') as HTMLInputElement
    input.value = '88'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    button('计算结果').click()
    await settle()
    button('配置条件').click()
    await settle()
    expect(input.value).toBe('88')
    store.data.config.minLevel = 21
    await run()
    expect(SearchWorker.instances).toHaveLength(0)
    expect(document.querySelector('.optimizer-condition-columns')).not.toBeNull()
    expect(document.querySelector('[role="alert"]')?.textContent).toContain('等级范围')
  })
  it('keeps the worker alive across views, stops on edits and ignores late messages', async () => {
    const { store } = await mountPage()
    const worker = await run()
    expect(worker).toBeDefined()
    button('配置条件').click()
    await settle()
    expect(worker.terminate).not.toHaveBeenCalled()
    store.data.config.count = 3
    await settle()
    expect(worker.terminate).toHaveBeenCalledOnce()
    expect(document.body.textContent).toContain('条件已修改，搜索已停止')
    const payload = worker.postMessage.mock.calls[0]![0]
    worker.send('done', solve(payload.inventory, payload.config))
    await settle()
    expect(document.querySelectorAll('.optimizer-result-row')).toHaveLength(0)
  })
  it('clears results on snapshot change and terminates resources on unmount', async () => {
    const { store } = await mountPage()
    const worker = await run()
    const payload = worker.postMessage.mock.calls[0]![0]
    worker.send('done', solve(payload.inventory, payload.config))
    await settle()
    expect(document.querySelectorAll('.optimizer-result-row').length).toBeGreaterThan(0)
    const other = createSnapshot(inventoryFixture(1), 'other.json')
    store.data.snapshots.push(other)
    store.data.activeId = other.id
    await settle()
    expect(document.querySelectorAll('.optimizer-result-row')).toHaveLength(0)
    await run()
    const current = SearchWorker.instances.at(-1)!
    app!.unmount()
    app = undefined
    expect(current.terminate).toHaveBeenCalled()
  })
})

describe('result rows and locked equipment', () => {
  it('explains panel formulas in a toolbar tooltip accessible by hover and Escape', async () => {
    await mountPage()
    const trigger = document.querySelector<HTMLButtonElement>('[aria-label="计算公式与范围"]')!
    expect(trigger).not.toBeNull()
    trigger.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse' }))
    await vi.waitFor(() => expect(document.querySelector('[role="tooltip"]')?.textContent).toContain('角色基础攻击 + 武器基础攻击'))
    const content = document.querySelector('[role="tooltip"]')!.textContent!
    expect(content).toContain('百分比先相加')
    expect(content).toContain('100% + 各来源额外充能效率之和')
    expect(content).toContain('套装常驻加成')
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await vi.waitFor(() => expect(document.querySelector('[role="tooltip"]')).toBeNull())
  })

  it('highlights only bounded report targets, appends extra metrics and preserves the core metric order', async () => {
    const { store } = await mountPage()
    store.data.config.targets = [
      { key: 'em', min: 0, max: null },
      { key: 'atk', min: null, max: null },
      { key: 'healing', min: 0, max: null },
    ]
    store.data.config.sortBy = 'def'
    await settle()
    const worker = await run()
    const payload = worker.postMessage.mock.calls[0]![0]
    worker.send('done', solve(payload.inventory, payload.config))
    await settle()
    const overview = document.querySelector('.optimizer-build-overview')!
    expect([...overview.querySelectorAll<HTMLElement>('[data-metric]')].map((node) => node.dataset.metric)).toEqual(['hp', 'atk', 'def', 'critRate', 'critDmg', 'em', 'er', 'healing'])
    const targets = () => [...overview.querySelectorAll<HTMLElement>('.is-target [data-metric]')].map((node) => node.dataset.metric)
    expect(targets()).toEqual(['em', 'healing'])
    store.data.config.targets = []
    await settle()
    expect(targets()).toEqual(['em', 'healing'])
  })
  it('uses transient save feedback and tracks saved equipment only after persistence succeeds', async () => {
    const { store } = await mountPage()
    const worker = await run()
    const payload = worker.postMessage.mock.calls[0]![0]
    worker.send('done', solve(payload.inventory, payload.config))
    await settle()
    const firstSave = () => document.querySelector<HTMLButtonElement>('.optimizer-save')!
    let finishSave!: () => void
    vi.mocked(saveWorkspace).mockImplementationOnce(() => new Promise<void>((resolve) => { finishSave = resolve }))
    firstSave().click()
    await settle()
    expect(firstSave().textContent).toContain('收藏中')
    expect(firstSave().disabled).toBe(true)
    expect(toast.success).not.toHaveBeenCalled()
    firstSave().click()
    expect(store.data.saved).toHaveLength(1)
    finishSave()
    await settle()
    expect(firstSave().textContent).toContain('已收藏')
    expect(firstSave().disabled).toBe(true)
    expect(store.status).toBe('')
    expect(toast.success).toHaveBeenCalledWith('方案已收藏到本地。')
    const secondSave = () => document.querySelectorAll<HTMLButtonElement>('.optimizer-save')[1]!
    vi.mocked(saveWorkspace).mockRejectedValueOnce(new Error('synthetic persistence failure'))
    secondSave().click()
    await settle()
    expect(secondSave().textContent?.trim()).toBe('收藏')
    expect(secondSave().disabled).toBe(false)
    expect(store.data.saved).toHaveLength(1)
    expect(toast.error).toHaveBeenCalledWith('收藏失败：synthetic persistence failure')
    secondSave().click()
    await settle()
    expect(secondSave().textContent).toContain('已收藏')
    expect(store.data.saved).toHaveLength(2)
    expect(firstSave().textContent).toContain('已收藏')
    button('配置条件').click()
    await settle()
    button('计算结果').click()
    await settle()
    expect(firstSave().textContent).toContain('已收藏')
  })

  it('shows target gaps only in tooltips on the entire unmet metric row', async () => {
    const { store } = await mountPage()
    store.data.config.targets = [
      { key: 'em', min: 10000, max: null },
      { key: 'critRate', min: null, max: 0 },
    ]
    await settle()
    const worker = await run()
    const payload = worker.postMessage.mock.calls[0]![0]
    const report = solve(payload.inventory, payload.config)
    worker.send('done', report)
    await settle()
    const overview = document.querySelector('.optimizer-build-overview')!
    expect(overview.querySelector('.error-message')).toBeNull()
    expect(overview.querySelector('.warning-text')).toBeNull()
    expect(overview.textContent).not.toContain('还差')
    const em = overview.querySelector<HTMLElement>('[data-metric="em"]')!.closest<HTMLElement>('.optimizer-build-stat-row')!
    expect(em.classList.contains('is-unmet')).toBe(true)
    expect(em.classList.contains('is-target')).toBe(true)
    expect(em.querySelector('dt')?.textContent).toBe('元素精通')
    em.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse' }))
    const gap = report.results[0]!.gaps.find((gap) => gap.key === 'em')!
    await vi.waitFor(() => expect(document.querySelector('[role="tooltip"]')?.textContent).toContain(`元素精通还差 ${formatMetric('em', Math.abs(gap.delta))}`))
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await vi.waitFor(() => expect(document.querySelector('[role="tooltip"]')).toBeNull())
    const crit = overview.querySelector<HTMLElement>('[data-metric="critRate"]')!.closest<HTMLElement>('.optimizer-build-stat-row')!
    crit.focus()
    await vi.waitFor(() => expect(document.querySelector('[role="tooltip"]')?.textContent).toContain('暴击率超出上限'))
  })
  it('distinguishes incomplete, failed and empty completed searches', async () => {
    await mountPage()
    let worker = await run()
    expect(document.querySelector('.optimizer-toolbar [role="progressbar"]')).toBeNull()
    const progress = document.querySelector('.optimizer-result-view [role="progressbar"]')!
    expect(progress.getAttribute('data-state')).toBe('indeterminate')
    expect(progress.hasAttribute('aria-valuenow')).toBe(false)
    expect(document.querySelector('.optimizer-view-tabs')?.textContent).not.toContain('搜索中')
    let payload = worker.postMessage.mock.calls[0]![0]
    const report = solve(payload.inventory, payload.config)
    worker.send('progress', { ...report, complete: false, combinations: 100, coveredCombinations: 40 })
    await settle()
    expect(progress.getAttribute('aria-valuenow')).toBe('40')
    expect(document.querySelector('.optimizer-search-percent')?.textContent).toBe('40%')
    expect(document.querySelector<SVGElement>('.optimizer-search-indicator')?.style.strokeDasharray).toBe('40 100')
    worker.send('done', { ...solve(payload.inventory, payload.config), complete: false })
    await settle()
    expect(document.body.textContent).toContain('搜索未完成')
    expect(document.querySelector('[role="progressbar"]')).toBeNull()
    expect(document.querySelector('.optimizer-toolbar-status')?.textContent).toContain('搜索未完成')
    expect(document.body.textContent).not.toContain('搜索完成')
    button('配置条件').click()
    worker = await run()
    worker.onerror?.()
    await settle()
    expect(document.querySelector('[role="alert"]')?.textContent).toContain('计算线程运行失败')
    expect(document.querySelector('.optimizer-toolbar [role="alert"]')).not.toBeNull()
    expect(worker.terminate).toHaveBeenCalled()
    button('配置条件').click()
    worker = await run()
    payload = worker.postMessage.mock.calls[0]![0]
    worker.send('done', { ...solve(payload.inventory, payload.config), results: [] })
    await settle()
    expect(document.body.textContent).not.toContain('搜索完成')
    expect(document.body.textContent).toContain('没有找到符合条件的组合')
    expect(document.querySelector('[role="alert"]')).toBeNull()
  })

  it('paginates complete rows and sorts retained search results without another search', async () => {
    const { store } = await mountPage()
    store.data.config.count = 25
    await settle()
    const worker = await run()
    const payload = worker.postMessage.mock.calls[0]![0]
    const report = solve(payload.inventory, payload.config)
    worker.send('done', report)
    await settle()
    expect(report.results).toHaveLength(25)
    expect(document.querySelectorAll('.optimizer-result-row')).toHaveLength(10)
    button('下一页').click()
    await settle()
    expect(document.querySelector('.optimizer-build-heading strong')?.textContent).toContain('11')
    await chooseSelect('display-sort', '攻击力')
    expect(document.querySelector('.optimizer-build-heading strong')?.textContent).toContain('1')
    expect(document.querySelectorAll('.optimizer-result-row')).toHaveLength(10)
    expect(SearchWorker.instances).toHaveLength(1)
  })

  it('shows five artifacts and final panels in a fixed metric order without source controls', async () => {
    const { snapshot } = await mountPage()
    for (const artifact of snapshot.inventory.artifacts)
      artifact.unactivatedSubstats = [{ key: 'def_', value: 7.3 }]
    const worker = await run()
    const payload = worker.postMessage.mock.calls[0]![0]
    worker.send('done', solve(payload.inventory, payload.config))
    await settle()
    const row = document.querySelector('.optimizer-result-row')!
    expect(row.querySelectorAll('.artifact-unactivated-stat')).toHaveLength(10)
    expect(row.querySelector('.artifact-unactivated-stat')?.getAttribute('title')).toContain('未激活')
    expect(document.querySelector('.optimizer-toolbar #display-sort')).not.toBeNull()
    expect(document.querySelectorAll('.optimizer-result-toolbar input[type="checkbox"]')).toHaveLength(0)
    expect(row.querySelector('.optimizer-stat-source')).toBeNull()
    expect(row.querySelectorAll('.artifact-card')).toHaveLength(5)
    expect([...row.querySelectorAll<HTMLElement>('[data-metric]')].map((node) => node.dataset.metric)).toEqual(['hp', 'atk', 'def', 'critRate', 'critDmg', 'em', 'er'])
  })
  it('saves and exports search-snapshot equipment even after configuration changes', async () => {
    const { store, snapshot } = await mountPage()
    const save = vi.spyOn(store, 'saveBuild').mockResolvedValue()
    const download = vi.spyOn(importModule, 'downloadJson').mockImplementation(() => {})
    const worker = await run()
    const payload = worker.postMessage.mock.calls[0]![0]
    const report = solve(payload.inventory, payload.config)
    worker.send('done', report)
    await settle()
    const rows = () => [...document.querySelectorAll<HTMLElement>('.optimizer-result-row')]
    const beforeOrder = rows().map((row) => row.dataset.resultIds)
    const beforeAtk = rows()[0]!.querySelector('[data-metric="atk"]')!.textContent
    const weapon = snapshot.inventory.weapons[0]!
    store.data.config.weaponId = snapshot.inventory.weapons[1]!.id
    await settle()
    expect(rows().map((row) => row.dataset.resultIds)).toEqual(beforeOrder)
    expect(SearchWorker.instances).toHaveLength(1)
    expect(document.querySelectorAll<HTMLButtonElement>('.optimizer-quick-trigger')[1]!.disabled).toBe(true)
    expect(rows()[0]!.querySelector('[data-metric="atk"]')!.textContent).toBe(beforeAtk)
    rows()[0]!.querySelector<HTMLButtonElement>('.optimizer-build-actions button')!.click()
    await settle()
    const saved = save.mock.calls[0]![0]
    expect(saved.weapon?.id).toBe(weapon.id)
    expect(saved.config.weaponId).toBe(weapon.id)
    expect(saved.result.stats).toEqual(report.results[0]!.stats)
    rows()[0]!.querySelectorAll<HTMLButtonElement>('.optimizer-build-actions button')[1]!.click()
    expect(download).toHaveBeenCalledWith(
      expect.objectContaining({ weapons: [expect.objectContaining({ id: weapon.id })] }),
      expect.any(String),
    )
    expect(rows()[0]!.querySelector('[data-metric="atk"]')!.textContent).toBe(beforeAtk)
  })
})
