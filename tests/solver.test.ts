import { describe, expect, it } from 'vitest'
import { computeStats, setBonusStats } from '@gdt/game-data/stats'
import { parseInventory } from '../src/domain/import'
import { compareBuilds, filterPool, rate, solve, validateConfig } from '../src/domain/solver'
import {
  defaultConfig,
  type Artifact,
  type BuildResult,
  type Inventory,
  type Metric,
  type Panel,
  type SearchConfig,
} from '../src/domain/types'
import { inventoryFixture } from './fixtures'

function config(): SearchConfig {
  return {
    ...defaultConfig(),
    setMode: 'any',
    characterKey: 'RaidenShogun',
    weaponId: 'w0',
    targets: [
      { key: 'er', min: 260, max: 310 },
      { key: 'critRate', min: 65, max: 85 },
    ],
  }
}
function bruteForce(inventory: Inventory, c: SearchConfig): BuildResult[] {
  const pools = filterPool(inventory, c),
    all: BuildResult[] = [],
    chosen: Artifact[] = []
  function visit(d: number) {
    if (d < 5) {
      for (const a of pools[d]!) {
        chosen.push(a)
        visit(d + 1)
        chosen.pop()
      }
      return
    }
    const counts = new Map<string, number>()
    for (const a of chosen) counts.set(a.setKey, (counts.get(a.setKey) ?? 0) + 1)
    if (c.setMode === 'four' && (counts.get(c.setA) ?? 0) < 4) return
    if (c.setMode === 'twoTwo' && ((counts.get(c.setA) ?? 0) < 2 || (counts.get(c.setB) ?? 0) < 2))
      return
    const s = computeStats(inventory.characters[0]!, inventory.weapons[0]!, chosen)
    const stats: Panel = {
      hp: s.hp,
      atk: s.atk,
      def: s.def,
      em: s.em,
      critRate: s.critRate,
      critDmg: s.critDmg,
      er: s.er,
      healing: s.healing,
      physicalDmg: s.physicalDmg,
      ...s.elementalDmg,
    }
    const rating = rate(stats, c)
    if (c.includeNear || rating.distance === 0)
      all.push({ ids: chosen.map((a) => a.id), stats, ...rating })
  }
  visit(0)
  return all.sort((a, b) => compareBuilds(a, b, c)).slice(0, c.count)
}
describe('full-pool optimizer', () => {
  it.each([
    ['Anastasya', 'Silverdawn'],
    ['Danica', 'TorrentsOfSpring'],
    ['Danica', 'BlazingLionfang'],
  ])('imports and searches 7.3 equipment with both new sets: %s / %s', (characterKey, weaponKey) => {
    const raw = inventoryFixture(2)
    raw.characters[0]!.key = characterKey
    raw.weapons[0]!.key = weaponKey
    raw.weapons[0]!.location = characterKey
    raw.artifacts.forEach((artifact) => {
      artifact.setKey = artifact.setKey === 'EmblemOfSeveredFate' ? 'EmpyreanSojourn' : 'EpochalAdvent'
      artifact.location = ''
    })
    const { inventory, warnings } = parseInventory(raw)
    expect(warnings).toEqual([])
    const c: SearchConfig = {
      ...config(), characterKey, setMode: 'twoTwo',
      setA: 'EmpyreanSojourn', setB: 'EpochalAdvent',
    }
    const report = solve(inventory, c)
    expect(report.complete).toBe(true)
    expect(report.results.length).toBeGreaterThan(0)
    expect(report.results).toEqual(bruteForce(inventory, c))
    const artifacts = report.results[0]!.ids.map((id) => inventory.artifacts.find((a) => a.id === id)!)
    expect(setBonusStats(artifacts)).toMatchObject({ enerRech_: 0.2, atk_: 0.18 })
  })
  it('ignores one to three star artifacts even when legacy configuration includes them', () => {
    expect(defaultConfig().rarities).toEqual([4, 5])
    const inv = inventoryFixture(1)
    const c = config()
    c.targets = []
    c.rarities = [1, 2, 3, 4, 5]
    const expected = solve(inv, c)
    const originals = [...inv.artifacts]
    for (const rarity of [1, 2, 3]) {
      inv.artifacts.push(
        ...originals.map((artifact) => ({
          ...artifact,
          id: `${artifact.id}-r${rarity}`,
          rarity,
          level: 0,
        })),
      )
    }
    expect(solve(inv, c)).toMatchObject({
      results: expected.results,
      poolSizes: expected.poolSizes,
      combinations: expected.combinations,
    })
    inv.artifacts.push({ ...originals[0]!, id: 'four-star', rarity: 4, level: 0 })
    expect(filterPool(inv, c)[0]!.map((artifact) => artifact.id)).toContain('four-star')
    c.rarities = [5]
    expect(filterPool(inv, c)[0]!.map((artifact) => artifact.id)).not.toContain('four-star')
  })
  it('rejects searches with more than five conditions at the worker calculation boundary', () => {
    const c = config()
    c.targets = (['hp', 'atk', 'def', 'em', 'critRate', 'er'] as Metric[]).map((key) => ({
      key,
      min: null,
      max: null,
    }))
    expect(() => solve(inventoryFixture(), c)).toThrow('最多同时设置 5 条')
  })
  for (const mode of ['any', 'four', 'twoTwo'] as const)
    for (const direction of ['asc', 'desc'] as const) {
      it(`agrees with exhaustive official-formula search: ${mode}, ${direction}`, () => {
        const inv = inventoryFixture(3),
          c = config()
        c.setMode = mode
        c.setA = 'EmblemOfSeveredFate'
        c.setB = 'GladiatorsFinale'
        c.direction = direction
        const actual = solve(inv, c)
        expect(actual.complete).toBe(true)
        expect(actual.coveredCombinations).toBe(inv.artifacts.filter((a) => a.slotKey === 'flower').length ** 5)
        expect(actual.results).toEqual(bruteForce(inv, c))
      })
    }
  it('retains nearest misses when no build can reach the target', () => {
    const inv = inventoryFixture(),
      c = config()
    c.targets = [{ key: 'er', min: 1000, max: null }]
    const r = solve(inv, c)
    expect(r.results).toHaveLength(10)
    expect(r.results.every((x) => x.gaps[0]?.side === 'min')).toBe(true)
    expect(r.results).toEqual(bruteForce(inv, c))
    c.includeNear = false
    expect(solve(inv, c).results).toEqual([])
  })
  it('keeps equality at rounded panel boundaries', () => {
    const inv = inventoryFixture(),
      c = config()
    const first = solve(inv, c).results[0]!
    c.targets = [{ key: 'er', min: first.stats.er, max: first.stats.er }]
    c.includeNear = false
    expect(solve(inv, c).results).toEqual(bruteForce(inv, c))
  })
  it('honors hard filters and detects empty slots', () => {
    const inv = inventoryFixture(),
      c = config()
    c.equipped = 'free'
    c.minLevel = 16
    c.maxLevel = 16
    c.mains.sands = ['atk_']
    expect(filterPool(inv, c).every((p) => p.length === 1)).toBe(true)
    expect(solve(inv, c).results).toHaveLength(1)
    c.mains.goblet = ['hp_']
    expect(solve(inv, c).results).toHaveLength(0)
  })
  it('rejects incompatible weapons and inverted target ranges', () => {
    const inv = inventoryFixture(),
      c = config()
    inv.weapons[0]!.key = 'IronSting'
    expect(() => validateConfig(inv, c)).toThrow('武器')
    inv.weapons[0]!.key = 'EngulfingLightning'
    c.targets = [{ key: 'er', min: 200, max: 100 }]
    expect(() => validateConfig(inv, c)).toThrow('下限')
  })
  it('finishes the complete search despite large elapsed times and reports incomplete progress', () => {
    const inv = inventoryFixture(7),
      c = config()
    c.targets = [{ key: 'er', min: 1000, max: null }]
    let clock = 0
    for (const a of inv.artifacts) {
      a.setKey = 'EmblemOfSeveredFate'
      a.level = 20
      a.substats = [{ key: 'critDMG_', value: 7.8 }]
    }
    const updates: boolean[] = []
    const coverage: number[] = []
    const r = solve(
      inv,
      c,
      (report) => {
        updates.push(report.complete)
        coverage.push(report.coveredCombinations)
      },
      () => {
        clock += 20000
        return clock
      },
    )
    expect(r.complete).toBe(true)
    expect(r.elapsed).toBeGreaterThan(120000)
    expect(updates.length).toBeGreaterThan(0)
    expect(updates.every((complete) => !complete)).toBe(true)
    expect(coverage[0]).toBeGreaterThan(0)
    expect(coverage.every((value, index) => value >= (coverage[index - 1] ?? 0) && value < r.combinations)).toBe(true)
    expect(r.coveredCombinations).toBe(r.combinations)
    expect(r.results.length).toBeGreaterThan(0)
    expect(r.results).toEqual(bruteForce(inv, c))
  })
  it('has no repeated physical item within a build, while keeping identical copies distinct', () => {
    const inv = inventoryFixture(),
      c = config()
    inv.artifacts.push({ ...inv.artifacts[0]!, id: 'duplicate-copy' })
    const r = solve(inv, c)
    expect(r.results).toEqual(bruteForce(inv, c))
    expect(r.results.every((x) => new Set(x.ids).size === 5)).toBe(true)
  })
  it('sorts feasible results before near results, supports scalar ordering', () => {
    const inv = inventoryFixture(),
      c = config()
    c.sortBy = 'atk'
    c.targets = []
    for (const direction of ['asc', 'desc'] as const) {
      c.direction = direction
      expect(solve(inv, c).results).toEqual(bruteForce(inv, c))
    }
  })
})
