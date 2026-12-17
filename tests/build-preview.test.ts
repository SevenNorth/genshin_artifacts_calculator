import { describe, expect, it } from 'vitest'
import {
  artifactStats,
  characterStats,
  computeStats,
  setBonusStats,
  weaponStats,
} from '@gdt/game-data/stats'
import { previewBuild } from '../src/domain/build-preview'
import { defaultConfig } from '../src/domain/types'
import { solve, validateConfigStep } from '../src/domain/solver'
import { inventoryFixture } from './fixtures'

describe('fixed build weapon preview', () => {
  it('recalculates the ATK base and percentage sources without changing artifacts or the search report', () => {
    const inventory = inventoryFixture(2)
    const config = {
      ...defaultConfig(),
      setMode: 'any' as const,
      characterKey: 'RaidenShogun',
      weaponId: inventory.weapons[0]!.id,
    }
    const report = solve(inventory, config)
    const result = report.results[0]!
    const original = structuredClone(result)
    const artifacts = result.ids.map((id) => inventory.artifacts.find((a) => a.id === id)!)
    const weapon = {
      ...inventory.weapons[0]!,
      id: 'preview-weapon',
      key: 'TheCatch',
      refinement: 5,
    }
    const previewConfig = { ...config, weaponId: weapon.id }
    const preview = previewBuild(result, inventory.characters[0]!, weapon, artifacts, previewConfig)
    const character = characterStats(inventory.characters[0]!)
    const weaponValues = weaponStats(weapon)
    const artifactValues = [...artifacts.map(artifactStats), setBonusStats(artifacts)]
    const percent =
      (character.atk_ ?? 0) +
      (weaponValues.atk_ ?? 0) +
      artifactValues.reduce((sum, a) => sum + (a.atk_ ?? 0), 0)
    const flat =
      (character.atk ?? 0) +
      (weaponValues.atk ?? 0) +
      artifactValues.reduce((sum, a) => sum + (a.atk ?? 0), 0)
    const expectedAttack = Math.round(
      ((character.baseAtk ?? 0) + (weaponValues.baseAtk ?? 0)) * (1 + percent) + flat,
    )
    expect(preview.stats.atk).toBe(expectedAttack)
    expect(preview.stats.atk).toBe(computeStats(inventory.characters[0]!, weapon, artifacts).atk)
    expect(preview.stats.atk).not.toBe(result.stats.atk)
    expect(preview.ids).toEqual(result.ids)
    expect(result).toEqual(original)
    expect(config.weaponId).toBe(inventory.weapons[0]!.id)
  })
  it('updates target gaps and can preview no weapon', () => {
    const inventory = inventoryFixture(1)
    const config = {
      ...defaultConfig(),
      setMode: 'any' as const,
      characterKey: 'RaidenShogun',
      weaponId: inventory.weapons[0]!.id,
      targets: [],
    }
    const result = solve(inventory, config).results[0]!
    const artifacts = inventory.artifacts
    const targetConfig = {
      ...config,
      targets: [{ key: 'atk' as const, min: result.stats.atk, max: null }],
    }
    const preview = previewBuild(result, inventory.characters[0]!, null, artifacts, targetConfig)
    expect(preview.stats.atk).toBeLessThan(result.stats.atk)
    expect(preview.gaps[0]?.key).toBe('atk')
    expect(preview.distance).toBeGreaterThan(0)
  })
})
describe('step validation', () => {
  it('checks the selected step without being blocked by unrelated incomplete fields', () => {
    const inventory = inventoryFixture()
    const config = defaultConfig()
    expect(() => validateConfigStep(inventory, config, 0)).toThrow('角色')
    expect(() => validateConfigStep(inventory, config, 4)).not.toThrow()
    config.count = 0
    expect(() => validateConfigStep(inventory, config, 4)).toThrow('方案数')
    config.targets = [{ key: 'atk', min: 2000, max: 1000 }]
    expect(() => validateConfigStep(inventory, config, 2)).toThrow('下限')
  })
})
