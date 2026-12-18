import type { Artifact, BuildResult, SearchConfig, Weapon } from './types'

export interface BuildView {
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
