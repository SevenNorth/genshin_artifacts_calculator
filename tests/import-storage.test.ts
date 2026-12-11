import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { createSnapshot, parseInventory } from '../src/domain/import'
import { loadWorkspace, saveWorkspace } from '../src/storage/db'
import { defaultConfig, type Workspace } from '../src/domain/types'
import { inventoryFixture } from './fixtures'
import { parseBackup } from '../src/domain/backup'
import { solve } from '../src/domain/solver'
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
    }
    data.config.count = 25
    await saveWorkspace(data)
    expect(await loadWorkspace()).toEqual(data)
  })
})
describe('portable backups', () => {
  it('restores snapshots, selected conditions and saved equipment without trusting stale result numbers', () => {
    const snapshot = createSnapshot(inventoryFixture(), 'saved.json'),
      c = defaultConfig()
    c.characterKey = 'RaidenShogun'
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
    })
    expect(restored.snapshots[0]!.id).not.toBe(snapshot.id)
    expect(restored.activeId).toBe(restored.snapshots[0]!.id)
    expect(restored.saved[0]!.snapshotId).toBe(restored.activeId)
    expect(restored.saved[0]!.result.stats).toEqual(result.stats)
    expect(restored.config.count).toBe(10)
    expect(restored.theme).toBe('dark')
    expect(restored.sidebarCollapsed).toBe(true)
  })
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
})
