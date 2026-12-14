/** Adapted from teyvat.me-tracker's characters.ts; see THIRD_PARTY_NOTICES.md. */
import {
  artifactMainStat,
  displayStat,
  computeStats,
  hasCharacterStats,
  hasWeaponStats,
  substatRolls,
} from '@gdt/game-data/stats'
import { characterImages, elementImage, travelerArt } from '@gdt/game-data/images'
import { characterInfo, gameName, imageUrl, weaponInfo } from './game'
import { object } from '../domain/import'
import { SLOTS, type Artifact, type Character, type Snapshot, type Weapon } from '../domain/types'

export const ELEMENTS = ['Pyro', 'Hydro', 'Anemo', 'Electro', 'Dendro', 'Cryo', 'Geo'] as const
export const WEAPON_TYPES = ['sword', 'claymore', 'polearm', 'catalyst', 'bow'] as const
export const TALENTS = ['auto', 'skill', 'burst'] as const
export type TalentKey = (typeof TALENTS)[number]
export type Gap = 'level' | 'weapon' | 'artifacts' | 'set'
export interface CharacterView extends Character {
  name: string
  rarity: number | null
  element: string | null
  weaponType: string | null
  weapon: Weapon | null
  artifacts: Artifact[]
  sets: { key: string; count: number; rarity: number }[]
  talent: Record<TalentKey, number | null>
  friendship: number | null
  exp: number | null
  friendshipExp: number | null
  obtainedAt: number | null
  gaps: Gap[]
  cv: number
  critRate: number | null
  critDmg: number | null
  haystack: string
}
export interface CharacterFilters {
  showManekins: boolean
  query: string
  element: string
  rarity: number | ''
  weaponType: string
  build: 'all' | 'ready' | 'needs' | Gap
  talents: 'all' | 'nine' | 'crowned' | 'below' | 'unknownTalents'
}
export const emptyFilters = (): CharacterFilters => ({
  showManekins: false,
  query: '',
  element: '',
  rarity: '',
  weaponType: '',
  build: 'all',
  talents: 'all',
})
export type CharacterSort =
  | 'default'
  | 'level'
  | 'constellation'
  | 'talents'
  | 'cv'
  | 'rarity'
  | 'element'
  | 'name'
  | 'friendship'
  | 'obtained'
const finite = (value: unknown, min: number, max = Number.MAX_SAFE_INTEGER): number | null =>
  typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max ? value : null
const integer = (value: unknown, min: number, max: number): number | null =>
  Number.isInteger(value) ? finite(value, min, max) : null
export const maxLevel = (ascension: number) => [20, 40, 50, 60, 70, 80, 90][ascension] ?? 90
export const artifactCV = (a: Artifact) =>
  a.substats.reduce(
    (sum, s) => sum + (s.key === 'critRate_' ? 2 * s.value : s.key === 'critDMG_' ? s.value : 0),
    0,
  )
/** Upstream RV normalizes displayed substats against the highest five-star roll. */
export function artifactRV(a: Artifact): number {
  const value = a.substats.reduce((sum, s) => {
    const rolls = substatRolls(5, s.key)
    const max = Math.max(...rolls) * (s.key.endsWith('_') ? 100 : 1)
    return sum + (max > 0 ? (s.value / max) * 100 : 0)
  }, 0)
  return Math.round(value / 10) * 10
}
export function characterArt(
  key: string,
  kind: 'namecard' | 'gacha' | 'attack' | 'skill' | 'burst',
): string {
  return imageUrl(
    kind === 'gacha' && key.startsWith('Traveler')
      ? travelerArt('F').gacha
      : characterImages(key)?.[kind],
  )
}
export const elementIcon = (element: string | null) =>
  imageUrl(elementImage(element as (typeof ELEMENTS)[number]))

function artifactCrit(pieces: Artifact[], key: 'critRate_' | 'critDMG_') {
  if (!pieces.length) return null
  let total = 0
  for (const piece of pieces) {
    if (piece.mainStatKey === key) {
      const main = artifactMainStat(piece.rarity, piece.level, key)
      if (main === undefined) return null
      total += displayStat(key, main)
    }
    for (const sub of piece.substats) if (sub.key === key) total += sub.value
  }
  return Number(total.toFixed(1))
}

export function buildRoster(snapshot: Snapshot): CharacterView[] {
  const rawCharacters = new Map<string, Record<string, unknown>>()
  if (Array.isArray(snapshot.raw.characters))
    for (const row of snapshot.raw.characters) {
      if (object(row) && typeof row.key === 'string' && !rawCharacters.has(row.key))
        rawCharacters.set(row.key, row)
    }
  const extras = object(snapshot.raw.gi_characters) ? snapshot.raw.gi_characters : {}
  return snapshot.inventory.characters.map((c) => {
    const meta = characterInfo(c.key)
    const owns = (location: string) =>
      location === c.key || (c.key.startsWith('Traveler') && location === 'Traveler')
    const weapon = snapshot.inventory.weapons.find((w) => owns(w.location)) ?? null
    const artifacts = SLOTS.flatMap((slot) => {
      const piece = snapshot.inventory.artifacts.find((a) => owns(a.location) && a.slotKey === slot)
      return piece ? [piece] : []
    })
    const counts = new Map<string, { count: number; rarity: number }>()
    for (const a of artifacts) {
      const set = counts.get(a.setKey) ?? { count: 0, rarity: a.rarity }
      set.count++
      set.rarity = Math.max(set.rarity, a.rarity)
      counts.set(a.setKey, set)
    }
    const sets = [...counts]
      .map(([key, value]) => ({ key, ...value }))
      .sort((a, b) => b.count - a.count)
    const source = rawCharacters.get(c.key)
    const rawTalent = object(source?.talent) ? source.talent : {}
    const talent = Object.fromEntries(
      TALENTS.map((key) => [key, integer(rawTalent[key], 1, 10)]),
    ) as CharacterView['talent']
    const rawExtra = extras[c.key]
    const extra = object(rawExtra) ? rawExtra : {}
    const gaps: Gap[] = []
    if (c.level < 90) gaps.push('level')
    if (!weapon || weapon.level < (weaponInfo(weapon.key)?.maxLevel ?? 90)) gaps.push('weapon')
    if (artifacts.length < 5 || artifacts.some((a) => a.level < [0, 4, 4, 12, 16, 20][a.rarity]!))
      gaps.push('artifacts')
    const bonuses = sets.reduce((sum, s) => sum + (s.count >= 4 ? 2 : s.count >= 2 ? 1 : 0), 0)
    if (artifacts.length && bonuses < 2) gaps.push('set')
    const name = gameName('characters', c.key)
    return {
      ...c,
      name,
      rarity: meta?.rarity ?? null,
      element: meta?.element ?? null,
      weaponType: meta?.weapon ?? null,
      weapon,
      artifacts,
      sets,
      talent,
      gaps,
      friendship: /^(Traveler|Manekin)/.test(c.key) ? null : integer(extra.friendship, 1, 10),
      exp: finite(extra.exp, 0),
      friendshipExp: finite(extra.friendshipExp, 0),
      obtainedAt:
        finite(extra.obtainedAt, 1, 8.64e12) === null ? null : Number(extra.obtainedAt) * 1000,
      cv: Number(artifacts.reduce((sum, a) => sum + artifactCV(a), 0).toFixed(1)),
      critRate: artifactCrit(artifacts, 'critRate_'),
      critDmg: artifactCrit(artifacts, 'critDMG_'),
      haystack: [
        name,
        gameName('characters', c.key, 'zh-CN'),
        gameName('characters', c.key, 'en'),
        c.key,
        meta?.element ?? '',
        meta ? gameName('elements', meta.element?.toLowerCase() ?? '') : '',
        ...(weapon
          ? [
              weapon.key,
              gameName('weapons', weapon.key, 'zh-CN'),
              gameName('weapons', weapon.key, 'en'),
            ]
          : []),
        ...sets.flatMap((s) => [
          s.key,
          gameName('sets', s.key, 'zh-CN'),
          gameName('sets', s.key, 'en'),
        ]),
      ]
        .join(' ')
        .toLocaleLowerCase(),
    }
  })
}
export function filterCharacters(
  list: CharacterView[],
  f: CharacterFilters,
  except?: 'element' | 'rarity',
): CharacterView[] {
  const words = f.query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean)
  return list.filter((c) => {
    if (!f.showManekins && (c.key === 'Manekin' || c.key === 'Manekina')) return false
    const levels = TALENTS.map((key) => c.talent[key])
    const known = levels.every((v): v is number => v !== null)
    return (
      (except === 'element' || !f.element || c.element === f.element) &&
      (except === 'rarity' || !f.rarity || c.rarity === f.rarity) &&
      (!f.weaponType || c.weaponType === f.weaponType) &&
      (f.build === 'all' ||
        (f.build === 'ready'
          ? !c.gaps.length
          : f.build === 'needs'
            ? c.gaps.length > 0
            : c.gaps.includes(f.build))) &&
      (f.talents === 'all' ||
        (f.talents === 'unknownTalents'
          ? !known
          : f.talents === 'crowned'
            ? levels.some((v) => v !== null && v >= 10)
            : known &&
              (f.talents === 'nine'
                ? levels.every((v) => v! >= 9)
                : levels.some((v) => v! < 9)))) &&
      words.every((word) => c.haystack.includes(word))
    )
  })
}
export function sortCharacters(
  list: CharacterView[],
  by: CharacterSort,
  ascending: boolean,
): CharacterView[] {
  const value = (c: CharacterView): number | null => {
    switch (by) {
      case 'constellation':
        return c.constellation
      case 'talents':
        return TALENTS.every((key) => c.talent[key] !== null)
          ? TALENTS.reduce((sum, key) => sum + c.talent[key]!, 0)
          : null
      case 'cv':
        return c.cv
      case 'rarity':
        return c.rarity
      case 'friendship':
        return c.friendship
      case 'obtained':
        return c.obtainedAt
      default:
        return c.level
    }
  }
  const direction = ascending ? 1 : -1
  return list.toSorted((a, b) => {
    if (by === 'name') return direction * a.name.localeCompare(b.name)
    if (by === 'element')
      return (
        direction * (a.element ?? '').localeCompare(b.element ?? '') || a.name.localeCompare(b.name)
      )
    const av = value(a),
      bv = value(b)
    if (av === null || bv === null)
      return av === bv ? a.key.localeCompare(b.key) : av === null ? 1 : -1
    return (
      direction * (av - bv) ||
      (by === 'default'
        ? ELEMENTS.indexOf(a.element as (typeof ELEMENTS)[number]) -
          ELEMENTS.indexOf(b.element as (typeof ELEMENTS)[number])
        : 0) ||
      a.key.localeCompare(b.key)
    )
  })
}
export function currentStats(c: CharacterView) {
  if (!hasCharacterStats(c.key) || (c.weapon && !hasWeaponStats(c.weapon.key))) return null
  return computeStats(c, c.weapon, c.artifacts)
}
export function substatTotals(c: CharacterView) {
  const totals = new Map<string, number>()
  for (const piece of c.artifacts)
    for (const s of piece.substats) totals.set(s.key, (totals.get(s.key) ?? 0) + s.value)
  return [...totals].map(([key, value]) => ({ key, value })).sort((a, b) => b.value - a.value)
}
export function mainValue(a: Artifact): string {
  const value = artifactMainStat(a.rarity, a.level, a.mainStatKey)
  if (value === undefined) return '—'
  return a.mainStatKey.endsWith('_')
    ? `${(value * 100).toFixed(1)}%`
    : Math.round(value).toLocaleString()
}
