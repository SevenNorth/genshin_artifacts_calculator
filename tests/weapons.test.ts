import { describe, expect, it } from 'vitest'
import type { Weapon } from '../src/domain/types'
import { createSnapshot } from '../src/domain/import'
import {
  buildArmory,
  emptyWeaponFilters,
  filterWeapons,
  groupWeapons,
  sortWeaponGroups,
  sortWeapons,
  weaponFacetCounts,
} from '../src/data/weapons'

const weapon = (changes: Partial<Weapon> & { gi_exp?: number } = {}) => ({
  key: 'EngulfingLightning',
  level: 90,
  ascension: 6,
  refinement: 1,
  location: '',
  lock: false,
  ...changes,
})
const snapshot = (weapons: unknown[]) => createSnapshot({ weapons }, 'synthetic-weapons.json')

describe('weapon inventory presentation', () => {
  it('stacks only identical spare copies and retains every concrete instance', () => {
    const source = snapshot([
      weapon(),
      weapon(),
      weapon({ location: 'RaidenShogun' }),
      weapon({ location: 'RaidenShogun' }),
      weapon({ lock: true }),
      weapon({ refinement: 2 }),
      weapon({ level: 80 }),
    ])
    const before = JSON.stringify(source)
    const { rows } = buildArmory(source)
    expect(rows).toHaveLength(6)
    expect(rows[0]!.instances.map((copy) => copy.id)).toEqual(['w0', 'w1'])
    expect(rows[0]!.count).toBe(2)
    expect(rows.filter((row) => row.location)).toHaveLength(2)
    expect(rows.flatMap((row) => row.instances.map((copy) => copy.id)).sort()).toEqual([
      'w0',
      'w1',
      'w2',
      'w3',
      'w4',
      'w5',
      'w6',
    ])
    expect(JSON.stringify(source)).toBe(before)
  })

  it('keeps capture EXP and skipped source indexes distinct without inventing zero EXP', () => {
    const { rows } = buildArmory(
      snapshot([
        { key: 'invalid', level: -1 },
        weapon({ gi_exp: 12 }),
        weapon({ gi_exp: 0 }),
        weapon(),
      ]),
    )
    expect(rows.map((row) => [row.id, row.exp])).toEqual([
      ['w1', 12],
      ['w2', 0],
      ['w3', null],
    ])
  })

  it('allocates spare refinement ranks once, finishing the most refined equipped copy first', () => {
    const source = snapshot([
      weapon({ refinement: 4, location: 'RaidenShogun' }),
      weapon({ refinement: 2, level: 80, location: 'Xiangling' }),
      weapon({ lock: true }),
      weapon({ lock: true }),
      weapon({ lock: true }),
      weapon({ key: 'DullBlade', level: 70, ascension: 4, location: 'Kaeya' }),
      weapon({ key: 'DullBlade', level: 70, ascension: 4 }),
    ])
    const { rows, refine } = buildArmory(source)
    expect(
      refine
        .get('EngulfingLightning')
        ?.targets.map((target) => [target.id, target.from, target.to]),
    ).toEqual([
      ['w0', 4, 5],
      ['w1', 2, 4],
    ])
    expect(refine.has('DullBlade')).toBe(false)
    expect(rows.reduce((sum, row) => sum + row.count, 0)).toBe(7)
  })

  it('combines filters and counts copies for facets with the other conditions applied', () => {
    const { rows, refine } = buildArmory(
      snapshot([
        weapon(),
        weapon(),
        weapon({ lock: true }),
        weapon({ key: 'FavoniusSword', lock: true }),
        weapon({ key: 'DullBlade', level: 70, ascension: 4, lock: true }),
      ]),
    )
    const filters = { ...emptyWeaponFilters(), lock: 'locked' as const, rarity: 5 }
    expect(filterWeapons(rows, filters, refine).map((row) => row.id)).toEqual(['w2'])
    expect(weaponFacetCounts(rows, filters, refine, 'rarity').get(1)).toBe(1)
    expect(
      weaponFacetCounts(rows, { ...emptyWeaponFilters(), type: 'polearm' }, refine, 'rarity').get(
        5,
      ),
    ).toBe(3)
    expect(
      filterWeapons(rows, { ...emptyWeaponFilters(), level: 'max' }, refine).find(
        (row) => row.key === 'DullBlade',
      ),
    ).toBeDefined()
  })

  it('searches weapon names, types and wielders in Chinese and English', () => {
    const { rows, refine } = buildArmory(snapshot([weapon({ location: 'RaidenShogun' }), weapon()]))
    expect(
      filterWeapons(rows, { ...emptyWeaponFilters(), query: 'ENGULFING Raiden' }, refine).map(
        (row) => row.id,
      ),
    ).toEqual(['w0'])
    expect(
      filterWeapons(rows, { ...emptyWeaponFilters(), query: '薙草 长柄' }, refine).reduce(
        (sum, row) => sum + row.count,
        0,
      ),
    ).toBe(2)
  })

  it('sorts quality by rarity before level and groups count all matching copies', () => {
    const { rows, refine } = buildArmory(
      snapshot([
        weapon({ level: 1, ascension: 0 }),
        weapon({ key: 'FavoniusSword' }),
        weapon({ key: 'FavoniusSword' }),
        weapon({ key: 'FavoniusSword', lock: true }),
      ]),
    )
    expect(sortWeapons(rows, 'quality', false)[0]!.key).toBe('EngulfingLightning')
    expect(sortWeapons(rows, 'level', false)[0]!.key).toBe('FavoniusSword')
    const groups = sortWeaponGroups(groupWeapons(rows, refine), 'count', false)
    expect(groups.map((group) => [group.key, group.count])).toEqual([
      ['FavoniusSword', 3],
      ['EngulfingLightning', 1],
    ])
    expect(groups[0]!.rows.flatMap((row) => row.instances)).toHaveLength(3)
  })

  it('keeps unknown weapons visible without assuming rarity, level cap or refinability', () => {
    const { rows, refine } = buildArmory(snapshot([weapon({ key: 'SyntheticUnknownWeapon' })]))
    expect(rows[0]).toMatchObject({
      name: 'SyntheticUnknownWeapon',
      rarity: null,
      maxLevel: null,
      exp: null,
    })
    expect(filterWeapons(rows, emptyWeaponFilters(), refine)).toHaveLength(1)
    expect(filterWeapons(rows, { ...emptyWeaponFilters(), level: 'max' }, refine)).toHaveLength(0)
    expect(refine.size).toBe(0)
  })
})
