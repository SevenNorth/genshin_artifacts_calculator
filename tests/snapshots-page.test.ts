// @vitest-environment happy-dom
import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, type App } from 'vue'
import { createPinia } from 'pinia'
import SnapshotsPage from '../src/pages/SnapshotsPage.vue'
import { useWorkspace } from '../src/stores/workspace'
import { createSnapshot } from '../src/domain/import'
import { inventoryFixture } from './fixtures'
import { loadWorkspace } from '../src/storage/db'

let app: App | undefined
afterEach(() => {
  app?.unmount()
  app = undefined
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})
async function mountPage() {
  const pinia = createPinia()
  const store = useWorkspace(pinia)
  const snapshots = ['111111111', '222222222', '111111111', ''].map((uid, index) =>
    createSnapshot({ ...inventoryFixture(), gi_player: { uid } }, `snapshot-${index}.json`),
  )
  store.data.snapshots = snapshots
  store.data.activeId = snapshots[0]!.id
  const host = document.createElement('div')
  document.body.append(host)
  app = createApp({ render: () => h(SnapshotsPage) })
  app.use(pinia).mount(host)
  await nextTick()
  return { store, snapshots }
}

describe('snapshot groups and selection', () => {
  it('groups each UID separately and keeps unknown UID snapshots visible', async () => {
    await mountPage()
    const groups = [...document.querySelectorAll('.snapshot-group')]
    expect(groups.map((group) => group.querySelector('h2')?.textContent)).toEqual([
      'UID 111111111', 'UID 222222222', '未提供 UID',
    ])
    expect(groups.map((group) => group.querySelectorAll('.snapshot-row').length)).toEqual([2, 1, 1])
    expect(document.querySelector('.storage-explainer')).toBeNull()
    expect(document.body.textContent).not.toContain('IndexedDB')
    expect(document.querySelectorAll('.is-current')).toHaveLength(1)
  })

  it('sets another UID snapshot as current and restores that selection after reload', async () => {
    const { store, snapshots } = await mountPage()
    const target = document.getElementById(`name-${snapshots[1]!.id}`)!.closest('article')!
    const button = [...target.querySelectorAll('button')].find((item) => item.textContent?.trim() === '设为当前')!
    button.click()
    await vi.waitFor(() => expect(target.textContent).toContain('当前快照'))
    await vi.waitFor(async () => expect((await loadWorkspace())?.activeId).toBe(snapshots[1]!.id))
    expect(store.storageError).toBe('')
    const reloaded = useWorkspace(createPinia())
    await reloaded.init()
    expect(reloaded.active?.id).toBe(snapshots[1]!.id)
    expect(document.querySelector('.comparison')).toBeNull()
  })

  it('only offers snapshots from the current UID for comparison', async () => {
    const { snapshots } = await mountPage()
    document.getElementById('comparison')!.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
    )
    await vi.waitFor(() => expect(document.querySelector('[role="option"]')).not.toBeNull())
    const options = [...document.querySelectorAll<HTMLElement>('[role="option"]')]
    expect(options.map((option) => option.textContent?.trim())).toEqual([
      '选择另一份快照', snapshots[2]!.name,
    ])
    options[1]!.click()
    await vi.waitFor(() => expect(document.querySelectorAll('.comparison-grid > div')).toHaveLength(5))
  })

  it('reports a failed switch instead of silently ignoring it', async () => {
    const { store } = await mountPage()
    vi.spyOn(store, 'activate').mockRejectedValue(new Error('synthetic save failure'))
    const button = [...document.querySelectorAll('button')].find((item) => item.textContent?.trim() === '设为当前')!
    button.click()
    await vi.waitFor(() => expect(document.querySelector('[role="alert"]')?.textContent).toContain('synthetic save failure'))
    expect(button.disabled).toBe(false)
  })

  it('immediately selects a newly imported snapshot and persists it', async () => {
    const { store } = await mountPage()
    const imported = createSnapshot({ ...inventoryFixture(), gi_player: { uid: '333333333' } }, 'new.json')
    const saving = store.addSnapshot(imported)
    expect(store.active?.id).toBe(imported.id)
    await saving
    await nextTick()
    expect(document.querySelector('.is-current input')?.getAttribute('id')).toBe(`name-${imported.id}`)
    const reloaded = useWorkspace(createPinia())
    await reloaded.init()
    expect(reloaded.active?.id).toBe(imported.id)
    expect(reloaded.data.snapshots).toHaveLength(5)
  })
})
