import names from '@gdt/game-data/data/text/names-zh-CN.json'
import english from '@gdt/game-data/data/text/names-en.json'
import coverageJson from '@gdt/game-data/data/missing-images.json'
import { artifactImage, characterImages, weaponImages, travelerIcon } from '@gdt/game-data/images'
import { GI_CDN_HOST, imageUrlOf, type ImageCoverage } from '@gdt/game-data/image-url'
import piecesZh from '@gdt/game-data/data/text/artifacts-zh-CN.json'
import piecesEn from '@gdt/game-data/data/text/artifacts-en.json'
import { characterInfo, weaponInfo } from '@gdt/game-data/catalog'
import { computeStats } from '@gdt/game-data/stats'
import type { Artifact, Character, Metric, Panel, Slot, Weapon } from '../domain/types'
import { locale, type Locale } from '../i18n'

export { characterInfo, weaponInfo }
type Section = 'characters' | 'weapons' | 'sets' | 'stats' | 'elements' | 'weaponTypes'
export function gameName(section: Section, key: string, language: Locale = locale.value): string {
  const cn = names[section] as Record<string, string>
  const en = english[section] as Record<string, string>
  return (language === 'en' ? en?.[key] : cn?.[key]) ?? en?.[key] ?? key
}
// Same coverage format used by teyvat.me; avoid importing its unrelated data loaders.
const imageData = coverageJson as unknown as { missing?: string[]; hosted?: string[] } | string[]
const coverage: ImageCoverage = Array.isArray(imageData)
  ? { missing: new Set(imageData), hosted: new Set() }
  : { missing: new Set(imageData.missing ?? []), hosted: new Set(imageData.hosted ?? []) }
export const imageUrl = (name: string | undefined): string => imageUrlOf(name, coverage)
export function pieceName(piece: Artifact) {
  const file = locale.value === 'en' ? piecesEn : piecesZh
  const names: Record<string, (string | null)[]> = file.pieces
  return (
    names[piece.setKey]?.[file.columns.pieces.indexOf(piece.slotKey)] ||
    gameName('sets', piece.setKey)
  )
}
const quality = ['', 'WHITE', 'GREEN', 'BLUE', 'PURPLE', 'ORANGE']
const cellGradients: Record<number, string> = {
  5: 'linear-gradient(150deg, #8a5a34 0%, #c98a46 100%)',
  4: 'linear-gradient(150deg, #5a4b84 0%, #9b74c9 100%)',
  3: 'linear-gradient(150deg, #3f5a7e 0%, #5c8ec2 100%)',
  2: 'linear-gradient(150deg, #3f6150 0%, #5f9474 100%)',
  1: 'linear-gradient(150deg, #545a66 0%, #828999 100%)',
}
export function itemCellBackground(rarity: number | null, small = false) {
  if (rarity === null || !cellGradients[rarity]) return {}
  return {
    background: `url('${GI_CDN_HOST}UI_QualityBg_${rarity}${small ? 's' : ''}.webp?v=2') 0 0 / 100% 100% no-repeat, ${cellGradients[rarity]}`,
  }
}
export function itemBackground(rarity: number) {
  return {
    '--quality-art': `url('${GI_CDN_HOST}UI_QUALITY_${quality[rarity]}.webp')`,
    '--item-emblem': `url('${GI_CDN_HOST}UI_ImgSign_ItemTips.webp')`,
  }
}
export function shortStat(key: string) {
  if (locale.value === 'en') return statName(key)
  const names: Record<string, string> = {
    hp: '生命',
    hp_: '生命%',
    atk: '攻击',
    atk_: '攻击%',
    def: '防御',
    def_: '防御%',
    critDMG_: '暴伤',
    critRate_: '暴击率',
    eleMas: '精通',
    enerRech_: '充能',
    heal_: '治疗',
  }
  return (
    names[key] ??
    gameName('stats', key).replace('元素伤害加成', '伤').replace('物理伤害加成', '物伤')
  )
}
export function icon(
  kind: 'character' | 'weapon' | 'artifact',
  key: string,
  slot?: Slot,
  ascension = 0,
): string {
  const name =
    kind === 'character'
      ? key.startsWith('Traveler')
        ? travelerIcon('F')
        : characterImages(key)?.icon
      : kind === 'weapon'
        ? weaponImages(key)?.[ascension >= 2 ? 1 : 0]
        : artifactImage(key, slot ?? 'flower')
  return imageUrlOf(name, coverage)
}
export const slotNames: Record<Slot, string> = {
  flower: '生之花',
  plume: '死之羽',
  sands: '时之沙',
  goblet: '空之杯',
  circlet: '理之冠',
}
export const metricNames: Record<Metric, string> = {
  hp: '生命值',
  atk: '攻击力',
  def: '防御力',
  em: '元素精通',
  critRate: '暴击率',
  critDmg: '暴击伤害',
  er: '元素充能效率',
  healing: '治疗加成',
  physicalDmg: '物理伤害加成',
  pyro: '火伤加成',
  hydro: '水伤加成',
  electro: '雷伤加成',
  cryo: '冰伤加成',
  anemo: '风伤加成',
  geo: '岩伤加成',
  dendro: '草伤加成',
}
export function formatMetric(key: Metric, n: number): string {
  return ['hp', 'atk', 'def', 'em'].includes(key)
    ? Math.round(n).toLocaleString('zh-CN')
    : `${n.toFixed(1)}%`
}
export function statName(key: string): string {
  return (
    gameName('stats', key) +
    (key.endsWith('_') && ['hp_', 'atk_', 'def_'].includes(key)
      ? locale.value === 'en'
        ? '%'
        : '百分比'
      : '')
  )
}
export function formatSub(key: string, value: number): string {
  return `${value}${key.endsWith('_') ? '%' : ''}`
}
export function panel(character: Character, weapon: Weapon | null, artifacts: Artifact[]): Panel {
  const s = computeStats(character, weapon, artifacts)
  return {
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
}
export const mainOptions = {
  sands: ['hp_', 'atk_', 'def_', 'eleMas', 'enerRech_'],
  goblet: [
    'hp_',
    'atk_',
    'def_',
    'eleMas',
    'physical_dmg_',
    'pyro_dmg_',
    'hydro_dmg_',
    'electro_dmg_',
    'cryo_dmg_',
    'anemo_dmg_',
    'geo_dmg_',
    'dendro_dmg_',
  ],
  circlet: ['hp_', 'atk_', 'def_', 'eleMas', 'critRate_', 'critDMG_', 'heal_'],
}
