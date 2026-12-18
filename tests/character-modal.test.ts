// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, shallowRef, type App } from 'vue'
import CharacterModal from '../src/components/characters/CharacterModal.vue'
import { buildRoster, type CharacterView } from '../src/data/characters'
import { createSnapshot } from '../src/domain/import'
import { inventoryFixture } from './fixtures'
import * as detailsModule from '../src/data/details'

vi.mock('../src/data/details', () => ({
  characterDetail: async () => ({
    talents: ['Attack', 'Skill', 'Burst'].map((name) => ({
      name,
      description: 'Synthetic talent',
    })),
    attributes: Array.from({ length: 3 }, () => [
      {
        label: 'Synthetic damage',
        values: Array.from({ length: 15 }, (_, i) => `${(i + 1) * 100}%`),
      },
    ]),
    constellations: Array.from({ length: 6 }, (_, i) => ({
      name: `C${i + 1}`,
      description: 'Synthetic constellation',
    })),
  }),
  weaponDetail: async () => undefined,
  setDetail: async () => undefined,
}))
vi.mock('../src/data/character-growth', async () => {
  const { shallowRef } = await import('vue')
  return { characterGrowth: shallowRef(), loadCharacterGrowth: async () => {} }
})

let app: App | undefined
afterEach(async () => {
  app?.unmount()
  app = undefined
  await nextTick()
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

async function settle() {
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
}
async function openCharacter(inventory = inventoryFixture(1)) {
  const [character] = buildRoster(createSnapshot(inventory, 'synthetic.json'))
  const selected = shallowRef<CharacterView | null>(null)
  const host = document.createElement('div')
  document.body.append(host)
  app = createApp({
    setup: () => () =>
      h('div', [
        h('button', { id: 'open-character', onClick: () => (selected.value = character!) }, 'Open'),
        h(CharacterModal, {
          character: selected.value,
          index: 0,
          total: 1,
          onClose: () => (selected.value = null),
        }),
      ]),
  })
  app.mount(host)
  const opener = document.getElementById('open-character')!
  opener.focus()
  opener.click()
  await settle()
  return {
    opener,
    talent: () => document.querySelector<HTMLButtonElement>('.character-talent-discs button')!,
    panel: () => document.querySelector<HTMLElement>('[data-slot="popover-content"]'),
    dialog: () => document.querySelector<HTMLElement>('.character-dialog'),
  }
}
function escape() {
  document.activeElement!.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
  )
}
function pointerDown(element: Element) {
  element.dispatchEvent(
    new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse', button: 0 }),
  )
}

describe('character dialog and detail popover', () => {
  it('shows piece lore below set effects using the shared divider and italic style', async () => {
    vi.spyOn(detailsModule, 'setDetail').mockResolvedValue({
      bonuses: [{ pieces: 2, description: '合成套装效果' }],
      lore: ['合成花描述', '合成羽描述', '合成沙描述', '合成杯描述', '合成冠描述'],
    })
    const { panel } = await openCharacter()
    const pieces = document.querySelectorAll('.character-artifact-piece')
    pieces[0]!.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }))
    await vi.waitFor(() => expect(panel()?.querySelector('.armory-lore')?.textContent).toContain('合成花描述'))
    expect(panel()?.textContent).toContain('合成套装效果')
    expect(panel()?.textContent).not.toContain('生之花描述')
    pieces[1]!.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }))
    await vi.waitFor(() => expect(panel()?.querySelector('.armory-lore')?.textContent).toContain('合成羽描述'))
    expect(panel()?.querySelector('.armory-lore')?.textContent).not.toContain('合成花描述')
  })
  it('shows circular upgrade markers beside equipped substats while retaining tier bars', async () => {
    const inventory = inventoryFixture(1)
    inventory.artifacts[0]!.level = 4
    inventory.artifacts[0]!.substats = [
      { key: 'critRate_', value: 7.8 },
      { key: 'critDMG_', value: 7.8 },
      { key: 'atk', value: 19 },
      { key: 'def', value: 23 },
    ]
    inventory.artifacts[1]!.substats = [{ key: 'def', value: 1 }]
    await openCharacter(inventory)
    const pieces = document.querySelectorAll('.character-artifact-piece')
    expect(pieces).toHaveLength(5)
    expect([...pieces[0]!.querySelectorAll('.artifact-substat-count')].map((node) => node.textContent)).toEqual(['1', '', '', ''])
    expect([...document.querySelectorAll('.artifact-substat-count')].every((node) => !node.hasAttribute('title'))).toBe(true)
    expect([...pieces[0]!.querySelectorAll('.roll-bars')].map((node) => node.children.length)).toEqual([1, 0, 0, 0])
    expect(pieces[0]!.querySelectorAll('.artifact-substat-name')).toHaveLength(4)
    expect(pieces[1]!.querySelector('.artifact-substat-count')?.textContent).toBe('?')
  })
  it('opens a labelled dialog and returns focus to the roster entry on close', async () => {
    const { opener, dialog } = await openCharacter()
    expect(dialog()?.tagName).toBe('DIV')
    expect(dialog()?.getAttribute('role')).toBe('dialog')
    expect(
      document.getElementById(dialog()!.getAttribute('aria-labelledby')!)?.textContent,
    ).toBeTruthy()
    expect(document.activeElement).toBe(dialog()!.querySelector('[aria-label="关闭"]'))
    escape()
    await vi.waitFor(() => expect(dialog()).toBeNull())
    await vi.waitFor(() => expect(document.activeElement).toBe(opener))
  })

  it('closes the pinned detail before the dialog and restores focus to each trigger', async () => {
    const { opener, talent, panel, dialog } = await openCharacter()
    talent().focus()
    talent().click()
    await settle()
    expect(panel()?.getAttribute('role')).toBe('dialog')
    expect(document.activeElement).toBe(panel())
    expect(talent().getAttribute('aria-controls')).toBe(panel()?.id)
    escape()
    await vi.waitFor(() => expect(panel()).toBeNull())
    expect(dialog()).not.toBeNull()
    await vi.waitFor(() => expect(document.activeElement).toBe(talent()))
    escape()
    await vi.waitFor(() => expect(dialog()).toBeNull())
    await vi.waitFor(() => expect(document.activeElement).toBe(opener))
  })

  it('previews without moving focus, then restores a pinned item after another preview', async () => {
    const { talent, panel } = await openCharacter()
    const focused = document.activeElement
    talent().dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }))
    await vi.waitFor(() => expect(panel()?.getAttribute('role')).toBe('tooltip'))
    expect(panel()?.hasAttribute('inert')).toBe(true)
    expect(document.activeElement).toBe(focused)
    talent().dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
    await settle()
    expect(panel()?.hasAttribute('inert')).toBe(false)
    const second = document.querySelectorAll<HTMLButtonElement>(
      '.character-talent-discs button',
    )[1]!
    second.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }))
    await vi.waitFor(() => expect(panel()?.textContent).toContain('Skill'))
    second.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }))
    await settle()
    expect(panel()?.textContent).toContain('Attack')
    expect(panel()?.getAttribute('role')).toBe('dialog')
    expect(talent().getAttribute('aria-expanded')).toBe('true')
  })

  it('uses two backdrop presses to dismiss an inner detail and then the dialog', async () => {
    const { talent, panel, dialog } = await openCharacter()
    talent().click()
    await settle()
    pointerDown(document.querySelector('.character-dialog-overlay')!)
    await vi.waitFor(() => expect(panel()).toBeNull())
    expect(dialog()).not.toBeNull()
    pointerDown(document.querySelector('.character-dialog-overlay')!)
    await vi.waitFor(() => expect(dialog()).toBeNull())
  })

  it('toggles and switches pinned triggers without closing the main dialog', async () => {
    const { talent, panel, dialog } = await openCharacter()
    talent().click()
    await settle()
    const second = document.querySelectorAll<HTMLButtonElement>(
      '.character-talent-discs button',
    )[1]!
    pointerDown(second)
    second.click()
    await settle()
    expect(panel()?.textContent).toContain('Skill')
    pointerDown(second)
    second.click()
    await vi.waitFor(() => expect(panel()).toBeNull())
    expect(dialog()).not.toBeNull()
  })

  it('keeps focus within the modal while its non-modal detail is open', async () => {
    const { opener, talent, panel } = await openCharacter()
    talent().click()
    await settle()
    opener.focus()
    await settle()
    expect(document.activeElement).toBe(talent())
    expect(panel()).not.toBeNull()
  })

  it('keeps the level slider interactive and updates the displayed talent attributes', async () => {
    const { talent, panel } = await openCharacter()
    talent().click()
    await settle()
    const attributes = [...panel()!.querySelectorAll('button')].find(
      (button) => button.textContent === '详细属性',
    )!
    attributes.click()
    await settle()
    const slider = panel()!.querySelector<HTMLElement>('[role="slider"]')!
    slider.focus()
    slider.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }),
    )
    await settle()
    expect(slider.getAttribute('aria-valuenow')).toBe('2')
    expect(panel()?.querySelector('output')?.textContent).toBe('Lv. 2')
    expect(panel()?.querySelector('.talent-attribute-table')?.textContent).toContain('200%')
    escape()
    await vi.waitFor(() => expect(panel()).toBeNull())
  })
})
