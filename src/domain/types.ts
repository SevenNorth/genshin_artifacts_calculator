export const SLOTS = ['flower', 'plume', 'sands', 'goblet', 'circlet'] as const
export type Slot = (typeof SLOTS)[number]
export interface Character {
  key: string
  level: number
  ascension: number
  constellation: number
}
export interface Weapon {
  id: string
  key: string
  level: number
  ascension: number
  refinement: number
  location: string
  lock: boolean
}
export interface Artifact {
  id: string
  setKey: string
  slotKey: Slot
  rarity: number
  level: number
  mainStatKey: string
  substats: { key: string; value: number }[]
  unactivatedSubstats?: { key: string; value: number }[]
  location: string
  lock: boolean
}
export interface Inventory {
  characters: Character[]
  weapons: Weapon[]
  artifacts: Artifact[]
}
export interface Snapshot {
  id: string
  name: string
  importedAt: number
  capturedAt: number | null
  source: string
  uid: string
  inventory: Inventory
  raw: Record<string, unknown>
  warnings: string[]
}
export const MAX_TARGETS = 5
export const METRICS = [
  'hp',
  'atk',
  'def',
  'em',
  'critRate',
  'critDmg',
  'er',
  'healing',
  'physicalDmg',
  'pyro',
  'hydro',
  'electro',
  'cryo',
  'anemo',
  'geo',
  'dendro',
] as const
export type Metric = (typeof METRICS)[number]
export type Panel = Record<Metric, number>
export interface StatTarget {
  key: Metric
  min: number | null
  max: number | null
}
export interface SearchConfig {
  characterKey: string
  weaponId: string
  setMode: 'any' | 'four' | 'twoTwo'
  setA: string
  setB: string
  mains: Record<'sands' | 'goblet' | 'circlet', string[]>
  rarities: number[]
  minLevel: number
  maxLevel: number
  equipped: 'all' | 'free' | 'current' | 'equipped'
  targets: StatTarget[]
  count: number
  sortBy: Metric | 'expectation'
  direction: 'desc' | 'asc'
  includeNear: boolean
}
export interface Gap {
  key: Metric
  value: number
  target: number
  delta: number
  side: 'min' | 'max'
}
export interface BuildResult {
  ids: string[]
  stats: Panel
  distance: number
  score: number
  gaps: Gap[]
}
export interface SearchReport {
  results: BuildResult[]
  nodes: number
  evaluated: number
  pruned: number
  elapsed: number
  complete: boolean
  poolSizes: number[]
  combinations: number
  coveredCombinations: number
}
export interface SavedBuild {
  id: string
  name: string
  snapshotId: string
  savedAt: number
  config: SearchConfig
  result: BuildResult
  artifacts: Artifact[]
  character: Character
  weapon: Weapon | null
}
export interface Workspace {
  version: 1
  snapshots: Snapshot[]
  activeId: string
  config: SearchConfig
  saved: SavedBuild[]
  theme: 'light' | 'dark'
  sidebarCollapsed?: boolean
  locale?: 'zh-CN' | 'en'
}
export function defaultConfig(): SearchConfig {
  return {
    characterKey: '',
    weaponId: '',
    setMode: 'four',
    setA: '',
    setB: '',
    mains: { sands: [], goblet: [], circlet: [] },
    rarities: [4, 5],
    minLevel: 0,
    maxLevel: 20,
    equipped: 'all',
    targets: [
      { key: 'critRate', min: 70, max: 90 },
      { key: 'er', min: 120, max: null },
    ],
    count: 10,
    sortBy: 'expectation',
    direction: 'desc',
    includeNear: true,
  }
}
