import { describe, expect, it } from 'vitest'
import {
  artifactCvRank,
  artifactFacetCounts,
  buildArtifactRows,
  clearMoreArtifactFilters,
  emptyArtifactFilters,
  filterArtifactRows,
  moreArtifactFilterCount,
  sortArtifactRows,
  summarizeArtifactSets,
  toggleArtifactPreset,
  formatArtifactRollValue,
} from '../src/data/artifacts'
import { inventoryFixture } from './fixtures'

describe('artifact inventory presentation', () => {
  it('keeps identical pieces as separate instances and reuses the main stat formula', () => {
    const first = inventoryFixture(1).artifacts[0]!
    const artifacts = [
      { ...first, id: 'first' },
      { ...first, id: 'second' },
    ]
    const before = JSON.stringify(artifacts)
    const rows = buildArtifactRows(artifacts)
    expect(rows.map((row) => row.id)).toEqual(['first', 'second'])
    expect(rows[0]!.mainValue).toBe(4780)
    expect(rows[0]!.cv).toBe(7.8)
    expect(JSON.stringify(artifacts)).toBe(before)
  })

  it('counts advanced categories rather than selected choices and resets only those categories', () => {
    const filters = {
      ...emptyArtifactFilters(),
      query: 'test',
      setKeys: ['set'],
      slots: ['flower'] as const,
      rarities: [5],
      mainStat: 'hp',
      substats: ['critRate_', 'critDMG_'],
      lines: 4,
      levelMin: 4,
      levelMax: 16,
      lock: 'locked' as const,
      equipped: 'equipped' as const,
      owners: ['RaidenShogun', 'HuTao'],
    }
    const editable = { ...filters, slots: [...filters.slots] }
    expect(moreArtifactFilterCount(editable)).toBe(6)
    const cleared = clearMoreArtifactFilters(editable)
    expect(moreArtifactFilterCount(cleared)).toBe(0)
    expect(cleared).toMatchObject({
      query: 'test',
      setKeys: ['set'],
      slots: ['flower'],
      rarities: [5],
      owners: ['RaidenShogun', 'HuTao'],
    })
    expect(editable.substats).toHaveLength(2)
  })

  it('uses OR within slots and rarities, AND within substats and combines the remaining filters', () => {
    const rows = buildArtifactRows(inventoryFixture(2).artifacts)
    const filters = {
      ...emptyArtifactFilters(),
      slots: ['flower', 'plume'] as const,
      rarities: [4, 5],
      substats: ['critDMG_', 'enerRech_'],
      owners: ['RaidenShogun'],
      levelMin: 16,
      levelMax: 20,
    }
    const matched = filterArtifactRows(rows, { ...filters, slots: [...filters.slots] })
    expect(matched.map((row) => row.artifact.slotKey)).toEqual(['flower', 'plume'])
    expect(
      filterArtifactRows(rows, { ...emptyArtifactFilters(), substats: ['critRate_'] }),
    ).toHaveLength(0)
  })

  it('computes facet counts with the other filters still applied', () => {
    const rows = buildArtifactRows(inventoryFixture(2).artifacts)
    const filters = {
      ...emptyArtifactFilters(),
      slots: ['flower'] as const,
      owners: ['RaidenShogun'],
    }
    const editable = { ...filters, slots: [...filters.slots] }
    expect(artifactFacetCounts(rows, editable, 'slots').get('goblet')).toBe(1)
    expect(artifactFacetCounts(rows, editable, 'rarities').get(5)).toBe(1)
  })

  it('sorts by CV and gives tied pieces the same rank within slot and rarity', () => {
    const first = inventoryFixture(1).artifacts[0]!
    const rows = buildArtifactRows([
      { ...first, id: 'low', substats: [{ key: 'critRate_', value: 3.9 }] },
      {
        ...first,
        id: 'high',
        substats: [
          { key: 'critRate_', value: 7.8 },
          { key: 'critDMG_', value: 15.6 },
        ],
      },
      { ...first, id: 'tie', substats: [{ key: 'critRate_', value: 3.9 }] },
    ])
    expect(sortArtifactRows(rows, 'cv', false).map((row) => row.id)).toEqual(['high', 'low', 'tie'])
    expect(artifactCvRank(rows[0]!, rows)).toEqual({ position: 2, of: 3 })
    expect(artifactCvRank(rows[2]!, rows)).toEqual({ position: 2, of: 3 })
    expect(rows.map((row) => row.id)).toEqual(['low', 'high', 'tie'])
  })

  it('summarizes each set and slot without dropping duplicate pieces', () => {
    const rows = buildArtifactRows(inventoryFixture(2).artifacts)
    const sets = summarizeArtifactSets(rows)
    expect(sets).toHaveLength(2)
    expect(sets.map((set) => set.count)).toEqual([5, 5])
    expect(sets[0]!.counts).toEqual([1, 1, 1, 1, 1])
    expect(sets[0]!.score).toBe(39)
    expect(summarizeArtifactSets([rows[0]!, { ...rows[0]!, id: 'duplicate' }])[0]).toMatchObject({
      count: 2,
      counts: [2, 0, 0, 0, 0],
      score: 7.8,
    })
  })

  it('keeps quality above other rarities for CV ordering and respects explicit ranges', () => {
    const first = inventoryFixture(1).artifacts[0]!
    const rows = buildArtifactRows([
      first,
      { ...first, id: 'four', rarity: 4, level: 16, substats: [{ key: 'critDMG_', value: 20 }] },
    ])
    expect(sortArtifactRows(rows, 'cv', false)[0]!.artifact.rarity).toBe(5)
    expect(
      filterArtifactRows(rows, { ...emptyArtifactFilters(), levelMax: 16 }).map((row) => row.id),
    ).toEqual(['four'])
  })

  it('does not convert an unavailable main stat into zero and keeps presets reversible', () => {
    const first = inventoryFixture(1).artifacts[0]!
    expect(
      buildArtifactRows([{ ...first, mainStatKey: 'SyntheticMissingStat' }])[0]!.mainValue,
    ).toBeNull()
    const original = { ...emptyArtifactFilters(), setKeys: ['EmblemOfSeveredFate'] }
    const preset = toggleArtifactPreset(original, 'feedable')
    expect(preset).toMatchObject({ rarities: [4, 3], lock: 'unlocked', equipped: 'free' })
    expect(toggleArtifactPreset(preset, 'feedable')).toEqual(original)
  })
  it('formats inferred roll tiers with two decimals rather than rounding to displayed substats', () => {
    expect(formatArtifactRollValue('critRate_', 3.5)).toBe('3.50%')
    expect(formatArtifactRollValue('eleMas', 16.32)).toBe('16.32')
  })
})
