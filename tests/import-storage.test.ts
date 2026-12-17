import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createSnapshot, parseInventory } from '../src/domain/import'
import { loadWorkspace, saveWorkspace } from '../src/storage/db'
import { defaultConfig, type Workspace } from '../src/domain/types'
import { inventoryFixture } from './fixtures'
import { parseBackup } from '../src/domain/backup'
import { solve } from '../src/domain/solver'
import { randomUUID } from '../src/utils/randomUUID'

const getRandomValues = globalThis.crypto.getRandomValues.bind(globalThis.crypto)
function withoutRandomUUID() {
  vi.stubGlobal('crypto', { getRandomValues })
}
afterEach(() => vi.unstubAllGlobals())

describe('local IDs', () => {
  it('uses the native UUID generator when available', () => {
    const nativeRandomUUID = vi.fn(() => 'native-id')
    vi.stubGlobal('crypto', { randomUUID: nativeRandomUUID })
    expect(randomUUID()).toBe('native-id')
    expect(nativeRandomUUID).toHaveBeenCalledOnce()
  })
  it('imports, persists and restores distinct snapshots without randomUUID', async () => {
    withoutRandomUUID()
    const first = createSnapshot(inventoryFixture(), 'lan.json')
    const second = createSnapshot(inventoryFixture(), 'lan.json')
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
    expect(first.id).toMatch(uuid)
    expect(second.id).toMatch(uuid)
    expect(second.id).not.toBe(first.id)
    const data: Workspace = {
      version: 1,
      snapshots: [first, second],
      activeId: first.id,
      config: defaultConfig(),
      saved: [],
      theme: 'light',
    }
    await saveWorkspace(data)
    expect(await loadWorkspace()).toEqual(data)
    const restored = parseBackup({ app: 'genshin_artifacts_calculator', ...data })
    expect(restored.snapshots[0]!.id).toMatch(uuid)
    expect(restored.snapshots[0]!.id).not.toBe(first.id)
    expect(restored.activeId).toBe(restored.snapshots[0]!.id)
  })
})
describe('GOOD / Leyline import', () => {
  it('accepts Leyline extras while retaining the original data for export', () => {
    const raw = {
      format: 'GOOD',
      version: 3,
      source: 'Teyvat.me Capture',
      timestamp: '2026-12-11T01:00:00Z',
      gi_player: { uid: 123456789 },
      ...inventoryFixture(),
    }
    const snapshot = createSnapshot(raw, 'account.json')
    expect(snapshot.inventory.artifacts).toHaveLength(15)
    expect(snapshot.uid).toBe('123456789')
    expect(snapshot.raw).toEqual(raw)
    expect(snapshot.warnings).toEqual([])
  })
  it('reports bad records and never collapses identical artifact copies', () => {
    const raw = inventoryFixture()
    raw.artifacts.push({ ...raw.artifacts[0]! })
    raw.artifacts.push({ ...raw.artifacts[0]!, rarity: 0 })
    const r = parseInventory(raw)
    expect(r.inventory.artifacts).toHaveLength(16)
    expect(r.warnings.join()).toContain('1 条记录')
    expect(new Set(r.inventory.artifacts.map((a) => a.id)).size).toBe(16)
  })
  it('allows an artifact-only file and rejects unrelated / empty JSON', () => {
    expect(
      parseInventory({ artifacts: inventoryFixture().artifacts }).inventory.characters,
    ).toEqual([])
    for (const raw of [null, {}, [], { artifacts: [] }, { artifacts: 'oops' }])
      expect(() => parseInventory(raw)).toThrow()
  })
  it('ignores blank padded substats and rejects repeated substats', () => {
    const a = inventoryFixture().artifacts[0]!
    const r = parseInventory({
      artifacts: [
        { ...a, substats: [...a.substats, { key: '', value: 0 }] },
        { ...a, substats: [a.substats[0], a.substats[0]] },
      ],
    })
    expect(r.inventory.artifacts).toHaveLength(1)
    expect(r.warnings).toHaveLength(1)
  })
})
describe('IndexedDB workspace persistence', () => {
  it('drops legacy search deadlines from local and backup configurations while preserving inventory and saved builds', async () => {
    const snapshot = createSnapshot(inventoryFixture(1), 'legacy.json')
    const config = {
      ...defaultConfig(),
      setMode: 'any' as const,
      characterKey: 'RaidenShogun',
      weaponId: snapshot.inventory.weapons[0]!.id,
    }
    const result = solve(snapshot.inventory, config).results[0]!
    const saved = {
      id: 'legacy-build',
      name: 'legacy',
      snapshotId: snapshot.id,
      savedAt: 1000,
      config: { ...config },
      result,
      artifacts: snapshot.inventory.artifacts,
      character: snapshot.inventory.characters[0]!,
      weapon: snapshot.inventory.weapons[0]!,
    }
    Reflect.set(config, 'seconds', 5)
    Reflect.set(saved.config, 'seconds', 20)
    const data: Workspace = {
      version: 1,
      snapshots: [snapshot],
      activeId: snapshot.id,
      config,
      saved: [saved],
      theme: 'light',
    }
    await saveWorkspace(data)
    const loaded = (await loadWorkspace())!
    expect(loaded.config).not.toHaveProperty('seconds')
    expect(loaded.saved[0]!.config).not.toHaveProperty('seconds')
    expect(loaded.snapshots).toEqual(data.snapshots)
    expect(loaded.saved[0]!.result).toEqual(result)
    const restored = parseBackup({ app: 'genshin_artifacts_calculator', ...data })
    expect(restored.config).not.toHaveProperty('seconds')
    expect(restored.saved[0]!.config).not.toHaveProperty('seconds')
    expect(restored.saved[0]!.result.stats).toEqual(result.stats)
    expect(restored.snapshots).toHaveLength(1)
    const removeLegacyField = vi.spyOn(Reflect, 'deleteProperty').mockImplementationOnce(() => {
      throw new Error('synthetic migration failure')
    })
    await expect(loadWorkspace()).rejects.toThrow('synthetic migration failure')
    removeLegacyField.mockRestore()
    expect((await loadWorkspace())?.snapshots).toEqual(data.snapshots)
  })
  it('roundtrips multiple snapshots, active selection, configuration and saved builds atomically', async () => {
    const first = createSnapshot(inventoryFixture(), 'first.json'),
      second = createSnapshot(inventoryFixture(), 'second.json')
    const data: Workspace = {
      version: 1,
      snapshots: [first, second],
      activeId: second.id,
      config: defaultConfig(),
      saved: [],
      theme: 'dark',
      sidebarCollapsed: true,
      locale: 'en',
    }
    data.config.count = 25
    await saveWorkspace(data)
    expect(await loadWorkspace()).toEqual(data)
  })
})
describe('portable backups', () => {
  it.each([false, true])(
    'restores snapshots, selected conditions and saved equipment without trusting stale result numbers (fallback: %s)',
    (fallback) => {
      if (fallback) withoutRandomUUID()
      const snapshot = createSnapshot(inventoryFixture(), 'saved.json'),
        c = defaultConfig()
      c.characterKey = 'RaidenShogun'
      c.setMode = 'any'
      c.weaponId = snapshot.inventory.weapons[0]!.id
      const result = solve(snapshot.inventory, c).results[0]!
      const saved = {
        id: 'old-build',
        name: 'test',
        snapshotId: snapshot.id,
        savedAt: 1000,
        config: c,
        result: { ...result, stats: { ...result.stats, atk: 999999 } },
        artifacts: result.ids.map((id) => snapshot.inventory.artifacts.find((a) => a.id === id)!),
        character: snapshot.inventory.characters[0]!,
        weapon: snapshot.inventory.weapons[0]!,
      }
      const restored = parseBackup({
        app: 'genshin_artifacts_calculator',
        version: 1,
        snapshots: [snapshot],
        activeId: snapshot.id,
        config: c,
        saved: [saved],
        theme: 'dark',
        sidebarCollapsed: true,
        locale: 'en',
      })
      expect(restored.snapshots[0]!.id).not.toBe(snapshot.id)
      expect(restored.activeId).toBe(restored.snapshots[0]!.id)
      expect(restored.saved[0]!.snapshotId).toBe(restored.activeId)
      expect(restored.saved[0]!.result.stats).toEqual(result.stats)
      expect(restored.config.count).toBe(10)
      expect(restored.theme).toBe('dark')
      expect(restored.sidebarCollapsed).toBe(true)
      expect(restored.locale).toBe('en')
    },
  )
  it('rejects malformed configuration before merging a backup', () => {
    expect(() =>
      parseBackup({
        app: 'genshin_artifacts_calculator',
        version: 1,
        snapshots: [],
        saved: [],
        config: { ...defaultConfig(), count: -5 },
      }),
    ).toThrow('配装条件')
  })
  it('restores older backups without a locale in Chinese', () => {
    expect(
      parseBackup({
        app: 'genshin_artifacts_calculator',
        version: 1,
        snapshots: [],
        saved: [],
        config: defaultConfig(),
      }).locale,
    ).toBe('zh-CN')
  })
})
