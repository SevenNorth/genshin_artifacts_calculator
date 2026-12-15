/** Adapted from teyvat.me-tracker's artifact inventory model; see THIRD_PARTY_NOTICES.md. */
import { artifactMainStat, displayStat } from '@gdt/game-data/stats'
import { SLOTS, type Artifact, type Slot } from '../domain/types'
import { artifactCV, artifactRV } from './characters'
import { maxLevel } from './artifact-rolls'
import { gameName, pieceName, statName } from './game'
import { locale, t } from '../i18n'

export const SUBSTAT_KEYS = [
  'critRate_',
  'critDMG_',
  'atk_',
  'hp_',
  'def_',
  'eleMas',
  'enerRech_',
  'atk',
  'hp',
  'def',
] as const
export const ARTIFACT_SORTS = ['quality', 'cv', 'rv', 'level', 'set'] as const
export type ArtifactSort = (typeof ARTIFACT_SORTS)[number]
export type ArtifactView = 'cards' | 'bag' | 'table' | 'sets'
export interface ArtifactFilters {
  query: string
  setKeys: string[]
  slots: Slot[]
  rarities: number[]
  mainStat: string
  substats: string[]
  lines: number
  levelMin: number
  levelMax: number
  lock: 'all' | 'locked' | 'unlocked'
  equipped: 'all' | 'equipped' | 'free'
  owners: string[]
}
export interface ArtifactRow {
  id: string
  artifact: Artifact
  name: string
  setName: string
  ownerName: string
  cv: number
  rv: number
  mainValue: number | null
  haystack: string
}
export interface ArtifactSetSummary {
  key: string
  name: string
  count: number
  best: (ArtifactRow | null)[]
  counts: number[]
  score: number
}
export const emptyArtifactFilters = (): ArtifactFilters => ({
  query: '',
  setKeys: [],
  slots: [],
  rarities: [],
  mainStat: '',
  substats: [],
  lines: 0,
  levelMin: 0,
  levelMax: 20,
  lock: 'all',
  equipped: 'all',
  owners: [],
})
export function clearMoreArtifactFilters(filters: ArtifactFilters): ArtifactFilters {
  const defaults = emptyArtifactFilters()
  return {
    ...defaults,
    query: filters.query,
    setKeys: [...filters.setKeys],
    slots: [...filters.slots],
    rarities: [...filters.rarities],
    owners: [...filters.owners],
  }
}
export function moreArtifactFilterCount(filters: ArtifactFilters) {
  return (
    Number(!!filters.mainStat) +
    Number(filters.substats.length > 0) +
    Number(filters.lines !== 0) +
    Number(filters.levelMin > 0 || filters.levelMax < 20) +
    Number(filters.lock !== 'all') +
    Number(filters.equipped !== 'all')
  )
}
const normalize = (text: string) =>
  text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().trim()
export function buildArtifactRows(artifacts: readonly Artifact[]): ArtifactRow[] {
  return artifacts.map((artifact) => {
    const main = artifactMainStat(artifact.rarity, artifact.level, artifact.mainStatKey)
    const setName = gameName('sets', artifact.setKey)
    const ownerName = artifact.location ? gameName('characters', artifact.location) : ''
    return {
      id: artifact.id,
      artifact,
      name: pieceName(artifact),
      setName,
      ownerName,
      cv: Number(artifactCV(artifact).toFixed(1)),
      rv: artifactRV(artifact),
      mainValue: main === undefined ? null : displayStat(artifact.mainStatKey, main),
      haystack: normalize(
        [
          artifact.setKey,
          setName,
          artifact.location,
          ownerName,
          t(artifact.slotKey),
          statName(artifact.mainStatKey),
          ...(['zh-CN', 'en'] as const).flatMap((language) => [
            gameName('sets', artifact.setKey, language),
            artifact.location ? gameName('characters', artifact.location, language) : '',
          ]),
        ].join(' '),
      ),
    }
  })
}
export function filterArtifactRows(
  rows: readonly ArtifactRow[],
  filters: ArtifactFilters,
  except?: 'slots' | 'rarities' | 'setKeys' | 'owners',
) {
  const words = normalize(filters.query).split(/\s+/).filter(Boolean)
  return rows.filter(
    ({ artifact: a, haystack }) =>
      (except === 'setKeys' || !filters.setKeys.length || filters.setKeys.includes(a.setKey)) &&
      (except === 'slots' || !filters.slots.length || filters.slots.includes(a.slotKey)) &&
      (except === 'rarities' || !filters.rarities.length || filters.rarities.includes(a.rarity)) &&
      (!filters.mainStat || a.mainStatKey === filters.mainStat) &&
      filters.substats.every((key) => a.substats.some((stat) => stat.key === key)) &&
      (!filters.lines || a.substats.length === filters.lines) &&
      a.level >= filters.levelMin &&
      a.level <= filters.levelMax &&
      (filters.lock === 'all' || (filters.lock === 'locked') === a.lock) &&
      (filters.equipped === 'all' || (filters.equipped === 'equipped') === !!a.location) &&
      (except === 'owners' || !filters.owners.length || filters.owners.includes(a.location)) &&
      words.every((word) => haystack.includes(word)),
  )
}
export function artifactFacetCounts(
  rows: readonly ArtifactRow[],
  filters: ArtifactFilters,
  facet: 'slots' | 'rarities' | 'setKeys' | 'owners',
) {
  const counts = new Map<string | number, number>()
  for (const row of filterArtifactRows(rows, filters, facet)) {
    const value =
      facet === 'slots'
        ? row.artifact.slotKey
        : facet === 'rarities'
          ? row.artifact.rarity
          : facet === 'setKeys'
            ? row.artifact.setKey
            : row.artifact.location
    counts.set(value, (counts.get(value) ?? 0) + 1)
  }
  return counts
}
export function sortArtifactRows(
  rows: readonly ArtifactRow[],
  sort: ArtifactSort,
  ascending: boolean,
) {
  const quality = (a: ArtifactRow, b: ArtifactRow) =>
    a.artifact.rarity - b.artifact.rarity || a.artifact.level - b.artifact.level || a.rv - b.rv
  return rows.toSorted((a, b) => {
    if ((sort === 'cv' || sort === 'rv') && a.artifact.rarity !== b.artifact.rarity)
      return b.artifact.rarity - a.artifact.rarity
    const primary =
      sort === 'quality'
        ? quality(a, b)
        : sort === 'level'
          ? a.artifact.level - b.artifact.level
          : sort === 'set'
            ? a.setName.localeCompare(b.setName, locale.value)
            : a[sort] - b[sort]
    return (
      (ascending ? 1 : -1) * primary ||
      quality(b, a) ||
      SLOTS.indexOf(a.artifact.slotKey) - SLOTS.indexOf(b.artifact.slotKey) ||
      a.id.localeCompare(b.id)
    )
  })
}
export function summarizeArtifactSets(rows: readonly ArtifactRow[]): ArtifactSetSummary[] {
  const groups = new Map<string, ArtifactRow[]>()
  for (const row of rows) {
    const group = groups.get(row.artifact.setKey)
    if (group) group.push(row)
    else groups.set(row.artifact.setKey, [row])
  }
  return [...groups].map(([key, group]) => {
    const best = SLOTS.map(
      (slot) =>
        group
          .filter((row) => row.artifact.slotKey === slot)
          .toSorted((a, b) => b.cv - a.cv || b.artifact.rarity - a.artifact.rarity)[0] ?? null,
    )
    return {
      key,
      name: group[0]!.setName,
      count: group.length,
      best,
      counts: SLOTS.map((slot) => group.filter((row) => row.artifact.slotKey === slot).length),
      score: Number(best.reduce((sum, row) => sum + (row?.cv ?? 0), 0).toFixed(1)),
    }
  })
}
export function formatArtifactValue(key: string, value: number | null) {
  return value === null
    ? t('missing')
    : value.toLocaleString(locale.value, { maximumFractionDigits: key.endsWith('_') ? 1 : 0 }) +
        (key.endsWith('_') ? '%' : '')
}
export function artifactCvRank(row: ArtifactRow, rows: readonly ArtifactRow[]) {
  const peers = rows.filter(
    (candidate) =>
      candidate.artifact.slotKey === row.artifact.slotKey &&
      candidate.artifact.rarity === row.artifact.rarity,
  )
  return {
    position: 1 + peers.filter((candidate) => candidate.cv > row.cv).length,
    of: peers.length,
  }
}
export function formatArtifactRollValue(key: string, value: number) {
  return value.toFixed(2) + (key.endsWith('_') ? '%' : '')
}
export function isArtifactPreset(
  filters: ArtifactFilters,
  preset: 'max' | 'zero' | 'spare' | 'feedable',
) {
  if (preset === 'max') return filters.levelMin === 20 && filters.levelMax === 20
  if (preset === 'feedable')
    return (
      filters.lock === 'unlocked' &&
      filters.equipped === 'free' &&
      filters.rarities.length === 2 &&
      [3, 4].every((value) => filters.rarities.includes(value))
    )
  return (
    filters.equipped === 'free' &&
    filters.rarities.length === 1 &&
    filters.rarities[0] === 5 &&
    filters.levelMin === 0 &&
    filters.levelMax === (preset === 'zero' ? 0 : 20)
  )
}
export function toggleArtifactPreset(
  filters: ArtifactFilters,
  preset: 'max' | 'zero' | 'spare' | 'feedable',
): ArtifactFilters {
  if (preset === 'max')
    return { ...filters, levelMin: isArtifactPreset(filters, preset) ? 0 : 20, levelMax: 20 }
  if (isArtifactPreset(filters, preset))
    return { ...filters, rarities: [], levelMin: 0, levelMax: 20, lock: 'all', equipped: 'all' }
  return {
    ...filters,
    rarities: preset === 'feedable' ? [4, 3] : [5],
    equipped: 'free',
    lock: preset === 'feedable' ? 'unlocked' : 'all',
    levelMin: 0,
    levelMax: preset === 'zero' ? 0 : 20,
  }
}
export { maxLevel }
