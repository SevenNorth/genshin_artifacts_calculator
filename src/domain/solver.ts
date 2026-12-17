import {
  artifactStats,
  characterStats,
  weaponStats,
  setBonusStats,
  hasCharacterStats,
  hasWeaponStats,
} from '@gdt/game-data/stats'
import { characterInfo, weaponInfo } from '@gdt/game-data/catalog'
import {
  METRICS,
  MAX_TARGETS,
  SLOTS,
  type Artifact,
  type BuildResult,
  type Character,
  type Gap,
  type Inventory,
  type Metric,
  type Panel,
  type SearchConfig,
  type SearchReport,
  type Weapon,
} from './types'

const index = Object.fromEntries(METRICS.map((k, i) => [k, i])) as Record<Metric, number>
const rawKeys = [
  'hp',
  'atk',
  'def',
  'eleMas',
  'critRate_',
  'critDMG_',
  'enerRech_',
  'heal_',
  'physical_dmg_',
  'pyro_dmg_',
  'hydro_dmg_',
  'electro_dmg_',
  'cryo_dmg_',
  'anemo_dmg_',
  'geo_dmg_',
  'dendro_dmg_',
]
const zero = () => new Float64Array(METRICS.length)
type Values = Record<string, number | undefined>
function vector(raw: Values, base: Values, isBase = false): Float64Array {
  return Float64Array.from(
    rawKeys.map((key, i) => {
      if (i < 3)
        return (
          (isBase ? (base[`base${key[0]!.toUpperCase()}${key.slice(1)}`] ?? 0) : 0) +
          (base[`base${key[0]!.toUpperCase()}${key.slice(1)}`] ?? 0) * (raw[`${key}_`] ?? 0) +
          (raw[key] ?? 0)
        )
      return (raw[key] ?? 0) * (i >= 4 ? 100 : 1)
    }),
  )
}
export function toPanel(v: ArrayLike<number>): Panel {
  return Object.fromEntries(
    METRICS.map((k, i) => [
      k,
      i < 4 ? Math.round(v[i]! + 1e-7) : Math.round(v[i]! * 10 + 1e-7) / 10,
    ]),
  ) as Panel
}
export function rate(
  stats: Panel,
  config: SearchConfig,
): Pick<BuildResult, 'distance' | 'score' | 'gaps'> {
  let distance = 0
  const gaps: Gap[] = []
  for (const t of config.targets) {
    const value = stats[t.key]
    const target =
      t.min !== null && value < t.min ? t.min : t.max !== null && value > t.max ? t.max : null
    if (target === null) continue
    const delta = value - target
    // Relative gaps put a percentage shortfall and an HP shortfall on a comparable scale.
    const scale = Math.max(Math.abs(target), ['hp', 'atk', 'def'].includes(t.key) ? 100 : 10)
    distance += Math.abs(delta) / scale
    gaps.push({ key: t.key, value, target, delta, side: delta < 0 ? 'min' : 'max' })
  }
  const score =
    config.sortBy === 'expectation'
      ? stats.atk *
        (1 + (Math.min(100, Math.max(0, stats.critRate)) * Math.max(0, stats.critDmg)) / 10000)
      : stats[config.sortBy]
  return { distance, score, gaps }
}
export function compareBuilds(a: BuildResult, b: BuildResult, config: SearchConfig): number {
  return (
    a.distance - b.distance ||
    (config.direction === 'desc' ? b.score - a.score : a.score - b.score) ||
    a.ids.join('|').localeCompare(b.ids.join('|'))
  )
}
export function filterPool(inventory: Inventory, config: SearchConfig): Artifact[][] {
  return SLOTS.map((slot) =>
    inventory.artifacts.filter((a) => {
      if (
        a.slotKey !== slot ||
        a.rarity < 4 ||
        !config.rarities.includes(a.rarity) ||
        a.level < config.minLevel ||
        a.level > config.maxLevel
      )
        return false
      if (config.equipped === 'free' && a.location) return false
      if (config.equipped === 'equipped' && !a.location) return false
      if (config.equipped === 'current' && a.location && a.location !== config.characterKey)
        return false
      if (slot === 'sands' || slot === 'goblet' || slot === 'circlet')
        if (config.mains[slot].length && !config.mains[slot].includes(a.mainStatKey)) return false
      return true
    }),
  )
}
export function validateConfig(
  inventory: Inventory,
  config: SearchConfig,
): { character: Character; weapon: Weapon | null } {
  for (let step = 0; step < 5; step++) validateConfigStep(inventory, config, step)
  return {
    character: inventory.characters.find((c) => c.key === config.characterKey)!,
    weapon: inventory.weapons.find((w) => w.id === config.weaponId) ?? null,
  }
}
export function validateConfigStep(inventory: Inventory, config: SearchConfig, step: number): void {
  if (step === 0) {
    const character = inventory.characters.find((c) => c.key === config.characterKey)
    if (!character || !hasCharacterStats(character.key))
      throw new Error('请先选择有基础数据的角色。')
    const weapon = config.weaponId ? inventory.weapons.find((w) => w.id === config.weaponId) : null
    if (config.weaponId && !weapon) throw new Error('所选武器不在当前快照中，请重新选择。')
    if (
      weapon &&
      (!hasWeaponStats(weapon.key) ||
        characterInfo(character.key)?.weapon !== weaponInfo(weapon.key)?.type)
    )
      throw new Error('武器类型不适合所选角色，或缺少该武器的基础数据。')
  }
  if (step === 3) {
    if (!config.rarities.length) throw new Error('请至少选择一种星级。')
    if (
      !Number.isInteger(config.minLevel) ||
      !Number.isInteger(config.maxLevel) ||
      config.minLevel < 0 ||
      config.maxLevel > 20 ||
      config.minLevel > config.maxLevel
    )
      throw new Error('圣遗物等级范围无效。')
    if (!['all', 'free', 'current', 'equipped'].includes(config.equipped))
      throw new Error('圣遗物装备状态无效。')
  }
  if (step === 4) {
    if (!Number.isInteger(config.count) || config.count < 1 || config.count > 100)
      throw new Error('目标方案数应为 1～100 的整数。')
    if (
      !['desc', 'asc'].includes(config.direction) ||
      ![...METRICS, 'expectation'].includes(config.sortBy)
    )
      throw new Error('搜索排序设置无效。')
  }
  if (step === 1) {
    if (config.setMode !== 'any' && !config.setA) throw new Error('请选择目标套装。')
    if (config.setMode === 'twoTwo' && (!config.setB || config.setA === config.setB))
      throw new Error('两件＋两件需要选择两种不同套装。')
    if (!['any', 'four', 'twoTwo'].includes(config.setMode)) throw new Error('套装模式无效。')
  }
  if (step === 2) {
    for (const t of config.targets) {
      if (
        !METRICS.includes(t.key) ||
        (t.min !== null && (!Number.isFinite(t.min) || t.min < 0)) ||
        (t.max !== null && (!Number.isFinite(t.max) || t.max < 0))
      )
        throw new Error('属性目标必须是非负数字，留空表示不限制。')
      if (t.min !== null && t.max !== null && t.min > t.max)
        throw new Error('属性下限不能大于上限。')
    }
  }
}
interface Candidate {
  artifact: Artifact
  values: Float64Array
}
/** Exact branch-and-bound over ALL filtered pieces; never truncate individual pools. */
export function solve(
  inventory: Inventory,
  config: SearchConfig,
  onProgress?: (r: SearchReport) => void,
  now: () => number = () => performance.now(),
): SearchReport {
  if (config.targets.length > MAX_TARGETS)
    throw new Error('最多同时设置 5 条属性条件，请移除多余条件。')
  const { character, weapon } = validateConfig(inventory, config)
  const start = now()
  const pools = filterPool(inventory, config)
  const poolSizes = pools.map((p) => p.length)
  const combinations = poolSizes.reduce((a, b) => a * b, 1)
  const base = characterStats(character) as Values
  if (weapon)
    for (const [key, value] of Object.entries(weaponStats(weapon)))
      base[key] = (base[key] ?? 0) + value
  const baseVector = vector(base, base, true)
  const report: SearchReport = {
    results: [],
    nodes: 0,
    evaluated: 0,
    pruned: 0,
    elapsed: 0,
    complete: true,
    poolSizes,
    combinations,
    coveredCombinations: 0,
  }
  if (!combinations) return report
  const sets = [...new Set(pools.flat().map((a) => a.setKey))]
  const bonuses = new Map<string, Float64Array[]>()
  const setMin = zero(),
    setMax = zero()
  // An intentionally loose safe bound: sum each available set's min/max contribution.
  for (const set of sets) {
    const table = Array.from({ length: 6 }, (_, count) =>
      vector(setBonusStats(Array.from({ length: count }, () => ({ setKey: set }))) as Values, base),
    )
    bonuses.set(set, table)
    for (let i = 0; i < METRICS.length; i++) {
      setMin[i] += Math.min(0, ...table.map((v) => v[i]!))
      setMax[i] += Math.max(0, ...table.map((v) => v[i]!))
    }
  }
  const order = pools.map((p, slot) => ({ p, slot })).sort((a, b) => a.p.length - b.p.length)
  const candidates: Candidate[][] = order.map(({ p }) =>
    p.map((artifact) => ({ artifact, values: vector(artifactStats(artifact) as Values, base) })),
  )
  const remainingCombinations = Array<number>(6).fill(1)
  for (let depth = 4; depth >= 0; depth--)
    remainingCombinations[depth] = candidates[depth]!.length * remainingCombinations[depth + 1]!
  const looseMin = Array.from({ length: 6 }, zero),
    looseMax = Array.from({ length: 6 }, zero)
  for (let d = 4; d >= 0; d--) {
    for (let i = 0; i < METRICS.length; i++) {
      looseMin[d]![i] = looseMin[d + 1]![i]! + Math.min(...candidates[d]!.map((a) => a.values[i]!))
      looseMax[d]![i] = looseMax[d + 1]![i]! + Math.max(...candidates[d]!.map((a) => a.values[i]!))
    }
  }
  // Prefer promising pieces while preserving every candidate, so an interrupted search is useful.
  candidates.forEach((pool) =>
    pool.sort((a, b) => {
      const heuristic = (c: Candidate) => {
        const expected = toPanel(baseVector.map((v, i) => v + c.values[i]! * 5))
        const r = rate(expected, config)
        return r.distance * 1e6 + (config.direction === 'desc' ? -r.score : r.score)
      }
      return heuristic(a) - heuristic(b)
    }),
  )
  const counts = new Map<string, number>()
  const chosen: Artifact[] = []
  const required =
    config.setMode === 'four'
      ? [[config.setA, 4] as const]
      : config.setMode === 'twoTwo'
        ? [[config.setA, 2] as const, [config.setB, 2] as const]
        : []
  let lastProgress = start
  function setPossible(depth: number): boolean {
    let totalMissing = 0
    for (const [set, need] of required) {
      const missing = Math.max(0, need - (counts.get(set) ?? 0))
      totalMissing += missing
      if (
        missing >
        candidates.slice(depth).filter((pool) => pool.some((c) => c.artifact.setKey === set)).length
      )
        return false
    }
    return totalMissing <= 5 - depth
  }
  function visit(depth: number, sums: Float64Array) {
    report.nodes++
    if (report.nodes % 2048 === 0) {
      const time = now()
      if (time - lastProgress > 300) {
        report.elapsed = time - start
        onProgress?.({ ...report, results: [...report.results], complete: false })
        lastProgress = time
      }
    }
    if (!setPossible(depth)) {
      report.pruned++
      report.coveredCombinations += remainingCombinations[depth]!
      return
    }
    // Round optimistic intervals exactly like the game panel to avoid excluding boundary matches.
    const low = toPanel(sums.map((v, i) => v + looseMin[depth]![i]! + setMin[i]!))
    const high = toPanel(sums.map((v, i) => v + looseMax[depth]![i]! + setMax[i]!))
    let lowerDistance = 0
    for (const t of config.targets) {
      const target =
        t.min !== null && high[t.key] < t.min
          ? t.min
          : t.max !== null && low[t.key] > t.max
            ? t.max
            : null
      if (target !== null)
        lowerDistance +=
          Math.abs((target === t.min ? high[t.key] : low[t.key]) - target) /
          Math.max(Math.abs(target), ['hp', 'atk', 'def'].includes(t.key) ? 100 : 10)
    }
    const worst = report.results.length === config.count ? report.results.at(-1)! : null
    if (
      (!config.includeNear && lowerDistance > 0) ||
      (worst && lowerDistance > worst.distance + 1e-10)
    ) {
      report.pruned++
      report.coveredCombinations += remainingCombinations[depth]!
      return
    }
    if (worst && worst.distance === 0 && lowerDistance === 0) {
      const optimistic =
        config.sortBy === 'expectation'
          ? config.direction === 'desc'
            ? high.atk *
              (1 + (Math.min(100, Math.max(0, high.critRate)) * Math.max(0, high.critDmg)) / 10000)
            : low.atk *
              (1 + (Math.min(100, Math.max(0, low.critRate)) * Math.max(0, low.critDmg)) / 10000)
          : config.direction === 'desc'
            ? high[config.sortBy]
            : low[config.sortBy]
      if (config.direction === 'desc' ? optimistic < worst.score : optimistic > worst.score) {
        report.pruned++
        report.coveredCombinations += remainingCombinations[depth]!
        return
      }
    }
    if (depth === 5) {
      report.coveredCombinations++
      const total = sums.slice()
      for (const [set, count] of counts) {
        const b = bonuses.get(set)![count]!
        for (let i = 0; i < total.length; i++) total[i] += b[i]!
      }
      const stats = toPanel(total)
      const rating = rate(stats, config)
      report.evaluated++
      if (!config.includeNear && rating.distance > 0) return
      const result: BuildResult = {
        ids: SLOTS.map((slot) => chosen.find((a) => a.slotKey === slot)!.id),
        stats,
        ...rating,
      }
      if (!worst || compareBuilds(result, worst, config) < 0) {
        report.results.push(result)
        report.results.sort((a, b) => compareBuilds(a, b, config))
        if (report.results.length > config.count) report.results.pop()
      }
      return
    }
    for (const c of candidates[depth]!) {
      chosen.push(c.artifact)
      counts.set(c.artifact.setKey, (counts.get(c.artifact.setKey) ?? 0) + 1)
      visit(
        depth + 1,
        sums.map((v, i) => v + c.values[i]!),
      )
      const count = counts.get(c.artifact.setKey)! - 1
      if (count) counts.set(c.artifact.setKey, count)
      else counts.delete(c.artifact.setKey)
      chosen.pop()
    }
  }
  visit(0, baseVector)
  report.complete = true
  report.elapsed = now() - start
  return report
}
