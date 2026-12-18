/** Adapted from teyvat.me-tracker's weapon model; see THIRD_PARTY_NOTICES.md. */
import type { WeaponType } from '@gdt/game-data/format'
import type { Snapshot, Weapon } from '../domain/types'
import { object } from '../domain/import'
import { locale } from '../i18n'
import { gameName, weaponInfo } from './game'

export const WEAPON_TYPES = ['sword', 'claymore', 'polearm', 'bow', 'catalyst'] as const
export const WEAPON_SORTS = ['quality', 'level', 'refinement', 'count', 'name', 'type'] as const
export type WeaponSort = (typeof WEAPON_SORTS)[number]
export type WeaponView = 'bag' | 'weapon' | 'list'
export interface WeaponRow extends Weapon {
  name: string
  rarity: number | null
  type: WeaponType | null
  maxLevel: number | null
  gameId: number | null
  exp: number | null
  ownerName: string
  haystack: string
  instances: Weapon[]
  count: number
}
export interface RefineInfo {
  targets: { id: string; ownerName: string; from: number; to: number }[]
}
export interface WeaponGroup {
  key: string
  name: string
  rarity: number | null
  type: WeaponType | null
  rows: WeaponRow[]
  best: WeaponRow
  count: number
  refine: RefineInfo | null
}
export interface WeaponFilters {
  query: string
  type: WeaponType | ''
  rarity: number | ''
  status: 'all' | 'equipped' | 'unequipped'
  lock: 'all' | 'locked' | 'unlocked'
  level: 'all' | 'max' | 'levelled' | 'base'
  refinable: boolean
}
export const emptyWeaponFilters = (): WeaponFilters => ({
  query: '',
  type: '',
  rarity: '',
  status: 'all',
  lock: 'all',
  level: 'all',
  refinable: false,
})
const normalize = (value: string) =>
  value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().trim()
const compareText = (a: string, b: string) => a.localeCompare(b, locale.value)
export const weaponLevelCap = (row: Pick<Weapon, 'ascension'> & { maxLevel?: number | null }) =>
  Math.min([20, 40, 50, 60, 70, 80, 90][row.ascension]!, row.maxLevel ?? Infinity)

function capturedExp(snapshot: Snapshot, weapon: Weapon): number | null {
  // Imported instance IDs retain their original array index, including skipped entries.
  const index = /^w(\d+)$/.exec(weapon.id)?.[1]
  const source: unknown =
    index !== undefined && Array.isArray(snapshot.raw.weapons)
      ? snapshot.raw.weapons[Number(index)]
      : undefined
  if (!object(source) || source.key !== weapon.key) return null
  const value = source.gi_exp
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : null
}

export function buildArmory(snapshot: Snapshot) {
  const stacks = new Map<string, WeaponRow>()
  for (const weapon of snapshot.inventory.weapons) {
    const meta = weaponInfo(weapon.key)
    const exp = capturedExp(snapshot, weapon)
    const stackKey = weapon.location
      ? weapon.id
      : JSON.stringify([
          weapon.key,
          weapon.level,
          weapon.ascension,
          weapon.refinement,
          weapon.lock,
          exp,
        ])
    const stack = stacks.get(stackKey)
    if (stack) {
      stack.instances.push(weapon)
      stack.count++
      continue
    }
    const name = gameName('weapons', weapon.key)
    const ownerName = weapon.location ? gameName('characters', weapon.location) : ''
    stacks.set(stackKey, {
      ...weapon,
      name,
      ownerName,
      rarity: meta?.rarity ?? null,
      type: meta?.type ?? null,
      maxLevel: meta?.maxLevel ?? null,
      gameId: meta?.id ?? null,
      exp,
      instances: [weapon],
      count: 1,
      haystack: normalize(
        [
          weapon.key,
          name,
          weapon.location,
          ownerName,
          ...(['zh-CN', 'en'] as const).flatMap((language) => [
            gameName('weapons', weapon.key, language),
            weapon.location ? gameName('characters', weapon.location, language) : '',
            meta ? gameName('weaponTypes', meta.type, language) : '',
          ]),
        ].join(' '),
      ),
    })
  }
  const rows = [...stacks.values()]
  const refine = new Map<string, RefineInfo>()
  for (const group of groupWeapons(rows)) {
    if (group.rarity === null || group.rarity < 3) continue
    let pool = group.rows
      .filter((row) => !row.location)
      .reduce((sum, row) => sum + row.refinement * row.count, 0)
    const targets: RefineInfo['targets'] = []
    for (const row of group.rows
      .filter((row) => row.location && row.refinement < 5)
      .toSorted((a, b) => b.refinement - a.refinement || b.level - a.level)) {
      const gain = Math.min(5 - row.refinement, pool)
      if (gain <= 0) continue
      pool -= gain
      targets.push({
        id: row.id,
        ownerName: row.ownerName,
        from: row.refinement,
        to: row.refinement + gain,
      })
    }
    if (targets.length) refine.set(group.key, { targets })
  }
  return { rows, refine }
}

export function groupWeapons(
  rows: readonly WeaponRow[],
  refine: ReadonlyMap<string, RefineInfo> = new Map(),
): WeaponGroup[] {
  const groups = new Map<string, WeaponRow[]>()
  for (const row of rows) {
    const same = groups.get(row.key)
    if (same) same.push(row)
    else groups.set(row.key, [row])
  }
  return [...groups].map(([key, same]) => {
    const copies = same.toSorted(
      (a, b) =>
        Number(!!b.location) - Number(!!a.location) ||
        b.level - a.level ||
        b.refinement - a.refinement ||
        Number(b.lock) - Number(a.lock) ||
        compareText(a.ownerName, b.ownerName),
    )
    const best = same.toSorted(
      (a, b) =>
        b.level - a.level ||
        b.refinement - a.refinement ||
        Number(!!b.location) - Number(!!a.location),
    )[0]!
    return {
      key,
      name: best.name,
      rarity: best.rarity,
      type: best.type,
      rows: copies,
      best,
      count: same.reduce((sum, row) => sum + row.count, 0),
      refine: refine.get(key) ?? null,
    }
  })
}

export function filterWeapons(
  rows: readonly WeaponRow[],
  filters: WeaponFilters,
  refine: ReadonlyMap<string, RefineInfo>,
  except?: 'type' | 'rarity',
) {
  const words = normalize(filters.query).split(/\s+/).filter(Boolean)
  return rows.filter(
    (row) =>
      (except === 'type' || !filters.type || row.type === filters.type) &&
      (except === 'rarity' || !filters.rarity || row.rarity === filters.rarity) &&
      (filters.status === 'all' || (filters.status === 'equipped') === !!row.location) &&
      (filters.lock === 'all' || (filters.lock === 'locked') === row.lock) &&
      (filters.level === 'all' ||
        (filters.level === 'max' && row.maxLevel !== null && row.level >= row.maxLevel) ||
        (filters.level === 'levelled' && row.level > 1) ||
        (filters.level === 'base' && row.level === 1)) &&
      (!filters.refinable || refine.has(row.key)) &&
      words.every((word) => row.haystack.includes(word)),
  )
}
export function weaponFacetCounts(
  rows: readonly WeaponRow[],
  filters: WeaponFilters,
  refine: ReadonlyMap<string, RefineInfo>,
  facet: 'type' | 'rarity',
) {
  const counts = new Map<string | number | null, number>()
  for (const row of filterWeapons(rows, filters, refine, facet)) {
    const key = row[facet]
    counts.set(key, (counts.get(key) ?? 0) + row.count)
  }
  return counts
}
// Missing catalog entries sort after known weapons in descending quality order.
const quality = (a: WeaponRow, b: WeaponRow) =>
  (a.rarity ?? 0) - (b.rarity ?? 0) ||
  a.level - b.level ||
  a.refinement - b.refinement ||
  (a.gameId ?? 0) - (b.gameId ?? 0)
const typeIndex = (row: WeaponRow) =>
  row.type ? WEAPON_TYPES.indexOf(row.type) : WEAPON_TYPES.length
function compareRows(a: WeaponRow, b: WeaponRow, sort: WeaponSort) {
  switch (sort) {
    case 'quality':
      return quality(a, b)
    case 'level':
      return a.level - b.level || a.ascension - b.ascension
    case 'refinement':
      return a.refinement - b.refinement
    case 'count':
      return a.count - b.count
    case 'name':
      return compareText(a.name, b.name)
    case 'type':
      return typeIndex(a) - typeIndex(b)
  }
}
export function sortWeapons(rows: readonly WeaponRow[], sort: WeaponSort, ascending: boolean) {
  return rows.toSorted(
    (a, b) =>
      (ascending ? 1 : -1) * compareRows(a, b, sort) ||
      quality(b, a) ||
      compareText(a.name, b.name) ||
      Number(!!b.location) - Number(!!a.location) ||
      compareText(a.ownerName, b.ownerName) ||
      a.id.localeCompare(b.id),
  )
}
export function sortWeaponGroups(
  groups: readonly WeaponGroup[],
  sort: WeaponSort,
  ascending: boolean,
) {
  return groups.toSorted(
    (a, b) =>
      (ascending ? 1 : -1) *
        (sort === 'count' ? a.count - b.count : compareRows(a.best, b.best, sort)) ||
      quality(b.best, a.best) ||
      compareText(a.name, b.name),
  )
}
