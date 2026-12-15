// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, shallowRef, type App } from 'vue'
import CharacterModal from '../src/components/characters/CharacterModal.vue'
import { buildRoster, type CharacterView } from '../src/data/characters'
import { createSnapshot } from '../src/domain/import'
import { inventoryFixture } from './fixtures'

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
})

async function settle() {
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await nextTick()
}
async function openCharacter() {
  const [character] = buildRoster(createSnapshot(inventoryFixture(1), 'synthetic.json'))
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
