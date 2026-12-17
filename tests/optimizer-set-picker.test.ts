// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, ref, type App } from 'vue'
import OptimizerSetPicker from '../src/components/optimizer/OptimizerSetPicker.vue'
import OptimizerSetEffect from '../src/components/optimizer/OptimizerSetEffect.vue'
import { setDetail } from '../src/data/details'
import { gameName } from '../src/data/game'

vi.mock('../src/data/details', () => ({ setDetail: vi.fn() }))
const detail = {
  bonuses: [
    { pieces: 2, description: '攻击力提高18%。' },
    { pieces: 4, description: '合成四件套效果。' },
  ],
  lore: [],
}
let app: App | undefined
afterEach(() => {
  app?.unmount()
  app = undefined
  document.body.innerHTML = ''
  vi.resetAllMocks()
})
async function mountPicker(disabledKey?: string) {
  vi.mocked(setDetail).mockResolvedValue(detail as Awaited<ReturnType<typeof setDetail>>)
  const selected = ref('')
  const host = document.createElement('div')
  document.body.append(host)
  app = createApp({
    render: () =>
      h(OptimizerSetPicker, {
        id: 'test-set',
        title: '目标套装',
        sets: ['EmblemOfSeveredFate', 'GladiatorsFinale'],
        disabledKey,
        modelValue: selected.value,
        'onUpdate:modelValue': (value) => {
          selected.value = value
        },
      }),
  })
  app.mount(host)
  await nextTick()
  document.getElementById('test-set')!.click()
  await vi.waitFor(() => expect(document.querySelectorAll('.optimizer-set-option')).toHaveLength(2))
  return selected
}
describe('optimizer set cards', () => {
  it('filters cards, prevents the disabled second set and selects another set', async () => {
    const selected = await mountPicker('EmblemOfSeveredFate')
    const options = [...document.querySelectorAll<HTMLButtonElement>('.optimizer-set-option')]
    expect(options[0]!.disabled).toBe(true)
    expect(options[0]!.querySelector('.game-icon')).not.toBeNull()
    const search = document.getElementById('test-set-search') as HTMLInputElement
    search.value = gameName('sets', 'GladiatorsFinale')
    search.dispatchEvent(new Event('input', { bubbles: true }))
    await nextTick()
    expect(document.querySelectorAll('.optimizer-set-option')).toHaveLength(1)
    document.querySelector<HTMLButtonElement>('.optimizer-set-option')!.click()
    await vi.waitFor(() => expect(selected.value).toBe('GladiatorsFinale'))
    expect(document.getElementById('test-set')?.textContent).toContain(
      gameName('sets', 'GladiatorsFinale'),
    )
    expect(document.getElementById('test-set')?.textContent).not.toContain('目标套装')
  })
  it('loads two-piece and four-piece effects when hovering a card', async () => {
    await mountPicker()
    document
      .querySelector('.optimizer-set-option')!
      .dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }))
    await vi.waitFor(() =>
      expect(document.querySelector('[role="tooltip"]')?.textContent).toContain('合成四件套效果'),
    )
    expect(document.querySelector('[role="tooltip"]')?.textContent).toContain('2 件套')
    expect(document.querySelector('[role="tooltip"]')?.textContent).toContain('4 件套')
    expect(setDetail).toHaveBeenCalledWith('EmblemOfSeveredFate', 'zh-CN')
  })
  it('shows a loading failure and allows retry instead of hiding it', async () => {
    vi.mocked(setDetail)
      .mockRejectedValueOnce(new Error('synthetic detail failure'))
      .mockResolvedValue(detail as Awaited<ReturnType<typeof setDetail>>)
    const host = document.createElement('div')
    document.body.append(host)
    app = createApp({ render: () => h(OptimizerSetEffect, { setKey: 'GladiatorsFinale' }) })
    app.mount(host)
    await vi.waitFor(() =>
      expect(document.querySelector('[role="alert"]')?.textContent).toContain(
        'synthetic detail failure',
      ),
    )
    document.querySelector<HTMLButtonElement>('button')!.click()
    await vi.waitFor(() => expect(document.body.textContent).toContain('合成四件套效果'))
    expect(document.querySelector('[role="alert"]')).toBeNull()
  })
})
