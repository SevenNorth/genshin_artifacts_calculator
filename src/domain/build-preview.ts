import { computeStats } from '@gdt/game-data/stats'
import { rate } from './solver'
import type { Artifact, BuildResult, Character, SearchConfig, Weapon } from './types'

export interface BuildPreview {
  result: BuildResult
  artifacts: Artifact[]
  config: SearchConfig
  weapon: Weapon | null
  rank: number
}

export function buildEquipmentKey(
  snapshotId: string,
  config: Pick<SearchConfig, 'characterKey' | 'weaponId'>,
  artifactIds: readonly string[],
): string {
  return JSON.stringify([snapshotId, config.characterKey, config.weaponId, [...artifactIds].sort()])
}

export function previewBuild(
  result: BuildResult,
  character: Character,
  weapon: Weapon | null,
  artifacts: Artifact[],
  config: SearchConfig,
): BuildResult {
  const values = computeStats(character, weapon, artifacts)
  const stats = {
    hp: values.hp,
    atk: values.atk,
    def: values.def,
    em: values.em,
    critRate: values.critRate,
    critDmg: values.critDmg,
    er: values.er,
    healing: values.healing,
    physicalDmg: values.physicalDmg,
    ...values.elementalDmg,
  }
  return { ids: [...result.ids], stats, ...rate(stats, config) }
}
