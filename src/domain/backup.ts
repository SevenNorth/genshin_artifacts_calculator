import { createSnapshot, object, parseInventory } from './import'
import { defaultConfig, METRICS, type SavedBuild, type SearchConfig, type Workspace } from './types'
import { validateConfig, rate } from './solver'
import { computeStats } from '@gdt/game-data/stats'
import { randomUUID } from '../utils/randomUUID'

function readConfig(raw: unknown): SearchConfig {
  if (!object(raw)) throw new Error('备份缺少配装条件。')
  const defaults = defaultConfig()
  const c = { ...defaults, ...raw } as SearchConfig
  // 旧版时限已停用，恢复时移除该字段，保留其余配置与收藏。
  Reflect.deleteProperty(c, 'seconds')
  if (
    !object(c.mains) ||
    !['sands', 'goblet', 'circlet'].every(
      (slot) =>
        Array.isArray(c.mains[slot as keyof typeof c.mains]) &&
        c.mains[slot as keyof typeof c.mains].every((v) => typeof v === 'string'),
    ) ||
    !Array.isArray(c.rarities) ||
    c.rarities.some((v) => ![1, 2, 3, 4, 5].includes(v)) ||
    !Array.isArray(c.targets) ||
    c.targets.length > METRICS.length ||
    c.targets.some(
      (t) =>
        !object(t) ||
        !METRICS.includes(t.key) ||
        (t.min !== null && (typeof t.min !== 'number' || !Number.isFinite(t.min) || t.min < 0)) ||
        (t.max !== null && (typeof t.max !== 'number' || !Number.isFinite(t.max) || t.max < 0)) ||
        (t.min !== null && t.max !== null && t.min > t.max),
    ) ||
    !Number.isInteger(c.count) ||
    c.count < 1 ||
    c.count > 100 ||
    !['any', 'four', 'twoTwo'].includes(c.setMode) ||
    !['desc', 'asc'].includes(c.direction) ||
    ![...METRICS, 'expectation'].includes(c.sortBy) ||
    !['all', 'free', 'current', 'equipped'].includes(c.equipped) ||
    !Number.isInteger(c.minLevel) ||
    !Number.isInteger(c.maxLevel) ||
    c.minLevel < 0 ||
    c.maxLevel > 20 ||
    c.minLevel > c.maxLevel ||
    ['characterKey', 'weaponId', 'setA', 'setB'].some(
      (k) => typeof c[k as keyof SearchConfig] !== 'string',
    ) ||
    typeof c.includeNear !== 'boolean'
  )
    throw new Error('备份的配装条件格式无效。')
  return c
}
/** Validate the entire backup before changing the live store. Restores merge; existing records survive. */
export function parseBackup(
  raw: unknown,
): Pick<
  Workspace,
  'snapshots' | 'activeId' | 'config' | 'saved' | 'theme' | 'sidebarCollapsed' | 'locale'
> {
  if (
    !object(raw) ||
    raw.app !== 'genshin_artifacts_calculator' ||
    raw.version !== 1 ||
    !Array.isArray(raw.snapshots)
  )
    throw new Error('不是受支持的圣遗物计算器备份。')
  if (raw.snapshots.length > 200 || !Array.isArray(raw.saved) || raw.saved.length > 1000)
    throw new Error('备份超过支持的数量，或缺少收藏数组。')
  const ids = new Map<string, string>()
  const snapshots = raw.snapshots.map((v, i) => {
    if (!object(v) || !object(v.raw) || typeof v.id !== 'string')
      throw new Error(`第 ${i + 1} 份快照缺少原始数据。`)
    const s = createSnapshot(
      v.raw,
      typeof v.name === 'string' ? v.name.slice(0, 120) : `快照 ${i + 1}`,
    )
    if (typeof v.importedAt === 'number' && Number.isFinite(v.importedAt) && v.importedAt > 0)
      s.importedAt = v.importedAt
    ids.set(v.id, s.id)
    return s
  })
  const config = readConfig(raw.config)
  const saved: SavedBuild[] = raw.saved.map((v, i) => {
    if (
      !object(v) ||
      !object(v.character) ||
      !Array.isArray(v.artifacts) ||
      v.artifacts.length !== 5
    )
      throw new Error(`第 ${i + 1} 条收藏格式无效。`)
    const { inventory, warnings } = parseInventory({
      characters: [v.character],
      weapons: v.weapon ? [v.weapon] : [],
      artifacts: v.artifacts,
    })
    if (
      warnings.length ||
      inventory.artifacts.length !== 5 ||
      new Set(inventory.artifacts.map((a) => a.slotKey)).size !== 5
    )
      throw new Error(`第 ${i + 1} 条收藏的装备数据无效。`)
    const c = readConfig(v.config)
    c.characterKey = inventory.characters[0]!.key
    c.weaponId = inventory.weapons[0]?.id ?? ''
    const { character, weapon } = validateConfig(inventory, c)
    const s = computeStats(character, weapon, inventory.artifacts)
    const stats = {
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
    return {
      id: randomUUID(),
      name: typeof v.name === 'string' ? v.name.slice(0, 120) : '恢复的方案',
      snapshotId: ids.get(String(v.snapshotId)) ?? '',
      savedAt: typeof v.savedAt === 'number' && Number.isFinite(v.savedAt) ? v.savedAt : Date.now(),
      config: c,
      character,
      weapon,
      artifacts: inventory.artifacts,
      result: { ids: inventory.artifacts.map((a) => a.id), stats, ...rate(stats, c) },
    }
  })
  return {
    snapshots,
    activeId: ids.get(String(raw.activeId)) ?? snapshots[0]?.id ?? '',
    config,
    saved,
    theme: raw.theme === 'dark' ? 'dark' : 'light',
    sidebarCollapsed: raw.sidebarCollapsed === true,
    locale: raw.locale === 'en' ? 'en' : 'zh-CN',
  }
}
