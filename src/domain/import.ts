import { artifactMainStat, hasCharacterStats, hasWeaponStats } from '@gdt/game-data/stats'
import { randomUUID } from '../utils/randomUUID'
import {
  SLOTS,
  type Artifact,
  type Character,
  type Inventory,
  type Snapshot,
  type Weapon,
} from './types'

const KEY = /^[A-Za-z][A-Za-z0-9_]{0,99}$/
const SUBS = new Set([
  'hp',
  'hp_',
  'atk',
  'atk_',
  'def',
  'def_',
  'eleMas',
  'enerRech_',
  'critRate_',
  'critDMG_',
])
const MAINS: Record<string, string[]> = {
  flower: ['hp'],
  plume: ['atk'],
  sands: ['hp_', 'atk_', 'def_', 'eleMas', 'enerRech_'],
  goblet: [
    'hp_',
    'atk_',
    'def_',
    'eleMas',
    'physical_dmg_',
    ...['pyro', 'hydro', 'electro', 'cryo', 'anemo', 'geo', 'dendro'].map((e) => `${e}_dmg_`),
  ],
  circlet: ['hp_', 'atk_', 'def_', 'eleMas', 'critRate_', 'critDMG_', 'heal_'],
}
export function object(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}
function key(v: unknown): v is string {
  return typeof v === 'string' && KEY.test(v)
}
function integer(v: unknown, min: number, max: number): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max
}
function location(v: unknown): string {
  return typeof v === 'string' && v.length < 100 ? v : ''
}
function phaseValid(level: number, ascension: number): boolean {
  return (
    level <= [20, 40, 50, 60, 70, 80, 90][ascension]! &&
    level >= [1, 20, 40, 50, 60, 70, 80][ascension]!
  )
}
function parseSubstats(raw: unknown, mainStatKey: string, seen: Set<string>): Artifact['substats'] | null {
  if (!Array.isArray(raw) || raw.length > 4) return null
  const stats: Artifact['substats'] = []
  for (const stat of raw) {
    if (object(stat) && (stat.key === '' || stat.key === undefined) && (stat.value === 0 || stat.value === undefined))
      continue
    if (
      !object(stat) || !key(stat.key) || !SUBS.has(stat.key) || stat.key === mainStatKey ||
      seen.has(stat.key) || typeof stat.value !== 'number' || !Number.isFinite(stat.value) ||
      stat.value < 0 || stat.value > 10000
    ) return null
    seen.add(stat.key)
    stats.push({ key: stat.key, value: stat.value })
  }
  return stats
}

/** 从原始导出补回旧库存未保存的可选字段，不改写已激活词条或装备身份。 */
export function restoreUnactivatedSubstats(snapshot: Snapshot): void {
  const rows = snapshot.raw.artifacts
  if (!Array.isArray(rows)) return
  for (const artifact of snapshot.inventory.artifacts) {
    if (artifact.unactivatedSubstats !== undefined || !/^a\d+$/.test(artifact.id)) continue
    const raw = rows[Number(artifact.id.slice(1))]
    if (!object(raw) || raw.unactivatedSubstats === undefined) continue
    if (
      raw.setKey !== artifact.setKey || raw.slotKey !== artifact.slotKey ||
      raw.rarity !== artifact.rarity || raw.level !== artifact.level ||
      raw.mainStatKey !== artifact.mainStatKey
    ) continue
    const seen = new Set<string>()
    const active = parseSubstats(raw.substats, artifact.mainStatKey, seen)
    if (!active || active.length !== artifact.substats.length ||
      active.some((stat, index) => stat.key !== artifact.substats[index]!.key || stat.value !== artifact.substats[index]!.value))
      continue
    const hidden = parseSubstats(raw.unactivatedSubstats, artifact.mainStatKey, seen)
    if (!hidden || active.length + hidden.length > 4) {
      const warning = '部分圣遗物的未激活词条格式无效，未补回；已激活词条保持不变。'
      if (!snapshot.warnings.includes(warning)) snapshot.warnings.push(warning)
      continue
    }
    artifact.unactivatedSubstats = hidden
  }
}
export function parseInventory(raw: unknown): { inventory: Inventory; warnings: string[] } {
  if (!object(raw)) throw new Error('文件内容必须是 JSON 对象。')
  if (!['characters', 'weapons', 'artifacts'].some((k) => Array.isArray(raw[k])))
    throw new Error('未找到 characters、weapons 或 artifacts 数组，请导入 GOOD / Leyline JSON。')
  const warnings: string[] = []
  const inventory: Inventory = { characters: [], weapons: [], artifacts: [] }
  for (const section of ['characters', 'weapons', 'artifacts'] as const) {
    if (raw[section] !== undefined && !Array.isArray(raw[section]))
      throw new Error(`${section} 必须是数组。`)
    const rows = (raw[section] ?? []) as unknown[]
    if (rows.length > 30000) throw new Error(`${section} 数量超过 30,000，请检查文件。`)
    let invalid = 0
    const characterKeys = new Set<string>()
    rows.forEach((v, i) => {
      if (!object(v)) {
        invalid++
        return
      }
      if (section === 'artifacts') {
        const { setKey, slotKey, rarity, level, mainStatKey } = v
        if (
          !key(setKey) ||
          !SLOTS.includes(slotKey as Artifact['slotKey']) ||
          !integer(rarity, 1, 5) ||
          !integer(level, 0, 20) ||
          !key(mainStatKey) ||
          !MAINS[String(slotKey)]?.includes(mainStatKey) ||
          artifactMainStat(rarity, level, mainStatKey) === undefined ||
          !Array.isArray(v.substats) ||
          v.substats.length > 4
        ) {
          invalid++
          return
        }
        const seen = new Set<string>()
        const substats = parseSubstats(v.substats, mainStatKey, seen)
        const unactivatedSubstats = v.unactivatedSubstats === undefined
          ? undefined
          : parseSubstats(v.unactivatedSubstats, mainStatKey, seen)
        if (!substats || unactivatedSubstats === null || substats.length + (unactivatedSubstats?.length ?? 0) > 4) {
          invalid++
          return
        }
        inventory.artifacts.push({
          id: `a${i}`,
          setKey,
          slotKey: slotKey as Artifact['slotKey'],
          rarity,
          level,
          mainStatKey,
          substats,
          ...(unactivatedSubstats === undefined ? {} : { unactivatedSubstats }),
          location: location(v.location),
          lock: v.lock === true,
        })
      } else {
        if (
          !key(v.key) ||
          !integer(v.level, 1, 90) ||
          !integer(v.ascension, 0, 6) ||
          !phaseValid(v.level, v.ascension)
        ) {
          invalid++
          return
        }
        if (section === 'characters') {
          if (!integer(v.constellation ?? 0, 0, 6) || characterKeys.has(v.key)) {
            invalid++
            return
          }
          characterKeys.add(v.key)
          inventory.characters.push({
            key: v.key,
            level: v.level,
            ascension: v.ascension,
            constellation: (v.constellation ?? 0) as number,
          })
          if (!hasCharacterStats(v.key))
            warnings.push(`角色 ${v.key} 尚无基础数值，可以浏览但暂不能计算配装。`)
        } else {
          if (!integer(v.refinement ?? 1, 1, 5)) {
            invalid++
            return
          }
          inventory.weapons.push({
            id: `w${i}`,
            key: v.key,
            level: v.level,
            ascension: v.ascension,
            refinement: (v.refinement ?? 1) as number,
            location: location(v.location),
            lock: v.lock === true,
          })
          if (!hasWeaponStats(v.key)) warnings.push(`武器 ${v.key} 尚无基础数值，暂不能用于配装。`)
        }
      }
    })
    if (invalid)
      warnings.push(`${section} 中有 ${invalid} 条记录格式无效或重复，未导入；请核对导入数量。`)
  }
  if (!Object.values(inventory).some((a) => a.length))
    throw new Error('文件中没有有效的角色、武器或圣遗物。')
  return { inventory, warnings }
}
export function createSnapshot(raw: unknown, filename: string): Snapshot {
  const parsed = parseInventory(raw)
  const data = raw as Record<string, unknown>
  const player = object(data.gi_player) ? data.gi_player : {}
  const time =
    typeof data.timestamp === 'string'
      ? Date.parse(data.timestamp)
      : typeof data.timestamp === 'number'
        ? data.timestamp < 1e12
          ? data.timestamp * 1000
          : data.timestamp
        : NaN
  return {
    id: randomUUID(),
    name: filename.replace(/\.json$/i, ''),
    importedAt: Date.now(),
    capturedAt: Number.isFinite(time) ? time : null,
    source: typeof data.source === 'string' ? data.source.slice(0, 120) : 'GOOD / Leyline',
    uid: String(player.uid ?? data.uid ?? ''),
    raw: data,
    ...parsed,
  }
}
export function downloadJson(value: unknown, filename: string): void {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
