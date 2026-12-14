// Adapted from teyvat.me-tracker/utils/artifact-rolls.ts for displayed GOOD totals.
import { substatRolls } from '@gdt/game-data/stats'
import type { Artifact } from '../domain/types'

/** Highest level per rarity; a substat rolls at every fourth level. */
const MAX_LEVEL: Readonly<Record<number, number>> = { 5: 20, 4: 16, 3: 12, 2: 4, 1: 4 }

export function maxLevel(rarity: number): number {
  return MAX_LEVEL[rarity] ?? 20
}

/** Upgrades an artifact of this rarity gets on the way to max level. */
function maxUpgrades(rarity: number): number {
  return Math.floor(maxLevel(rarity) / 4)
}

export function isPercentStat(key: string): boolean {
  return key.endsWith('_')
}

function getRollTiers(key: string, rarity: number) {
  const factor = isPercentStat(key) ? 100 : 1
  return substatRolls(rarity, key).map((roll) => roll * factor)
}

/**
 * The game shows (and irminsul exports) percentages rounded to 0.1 and flat
 * stats to whole numbers, so a sum of rolls matches within half of that.
 * Flat tiers are themselves rounded to 0.01, which adds up over six rolls.
 */
function tolerance(key: string, loose: boolean): number {
  const base = isPercentStat(key) ? 0.05 + 1e-6 : 0.5 + 0.031
  return loose ? base * 2 : base
}

/** 1 (lowest tier) to 4 (top tier). Below 3★ there are fewer tiers, aligned to the top. */
export type RollQuality = 1 | 2 | 3 | 4

export interface InferredRoll {
  value: number
  quality: RollQuality
}

interface Combo {
  /** Tier index of every roll, highest first. */
  tiers: number[]
  sum: number
}

const comboCache = new Map<string, Combo[]>()

/** Every multiset of 1..maxRolls tiers, with its sum. At most 209 for 4 tiers and 6 rolls. */
function combos(key: string, rarity: number): Combo[] {
  const cacheKey = `${rarity}:${key}`
  let list = comboCache.get(cacheKey)
  if (list) return list
  const tiers = getRollTiers(key, rarity)
  const maxRolls = 1 + maxUpgrades(rarity)
  list = []
  const out = list
  const walk = (from: number, picked: number[], sum: number) => {
    if (picked.length > 0) out.push({ tiers: [...picked], sum })
    if (picked.length === maxRolls) return
    for (let t = from; t >= 0; t--) {
      picked.push(t)
      walk(t, picked, sum + tiers[t]!)
      picked.pop()
    }
  }
  walk(tiers.length - 1, [], 0)
  comboCache.set(cacheKey, list)
  return list
}

interface RollOption {
  count: number
  tiers: number[]
  error: number
}

function rollOptions(key: string, value: number, rarity: number): RollOption[] {
  let options: RollOption[] = []
  if (value > 0) {
    for (const loose of [false, true]) {
      const limit = tolerance(key, loose)
      const byCount = new Map<number, RollOption>()
      for (const combo of combos(key, rarity)) {
        const error = Math.abs(combo.sum - value)
        if (error > limit) continue
        const count = combo.tiers.length
        const current = byCount.get(count)
        if (!current || error < current.error - 1e-9) {
          byCount.set(count, { count, tiers: combo.tiers, error })
        }
      }
      options = [...byCount.values()].sort((a, b) => a.count - b.count)
      if (options.length > 0) break
    }
  }
  return options
}

function toRolls(key: string, rarity: number, tiers: number[]): InferredRoll[] {
  const values = getRollTiers(key, rarity)
  const offset = 4 - values.length
  return tiers.map((t) => ({
    value: values[t]!,
    quality: Math.min(4, Math.max(1, offset + t + 1)) as RollQuality,
  }))
}

function possibleTotals(rarity: number, level: number, lines: number): number[] {
  const upgrades = Math.min(maxUpgrades(rarity), Math.floor(level / 4))
  const minStart = Math.max(0, rarity - 2)
  const maxStart = Math.min(4, rarity - 1)
  const totals: number[] = []
  for (let start = maxStart; start >= minStart; start--) {
    const opened = lines - start
    if (opened < 0 || opened > upgrades) continue
    totals.push(start + upgrades)
  }
  return totals
}

export function inferArtifactRolls(artifact: Artifact): InferredRoll[][] {
  const { rarity, substats } = artifact
  const options = substats.map((s) => rollOptions(s.key, s.value, rarity))
  const totals = possibleTotals(rarity, artifact.level, substats.length)

  let best: { pick: RollOption[]; error: number } | null = null
  if (totals.length > 0 && options.every((o) => o.length > 0)) {
    const pick: RollOption[] = []
    const walk = (index: number, count: number, error: number) => {
      if (index === options.length) {
        if (totals.includes(count) && (!best || error < best.error - 1e-9)) {
          best = { pick: [...pick], error }
        }
        return
      }
      for (const option of options[index]!) {
        pick.push(option)
        walk(index + 1, count + option.count, error + option.error)
        pick.pop()
      }
    }
    walk(0, 0, 0)
  }

  const chosen: (RollOption | undefined)[] =
    (best as { pick: RollOption[] } | null)?.pick ?? options.map((o) => o[0])
  return substats.map((s, i) => {
    const option = chosen[i]
    return option ? toRolls(s.key, rarity, option.tiers) : []
  })
}
