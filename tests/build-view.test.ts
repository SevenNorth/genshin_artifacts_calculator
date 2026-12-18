import { describe, expect, it } from 'vitest'
import { buildEquipmentKey } from '../src/domain/build-view'
import { defaultConfig } from '../src/domain/types'
import { validateConfigStep } from '../src/domain/solver'
import { inventoryFixture } from './fixtures'

describe('saved equipment identity', () => {
  it('ignores artifact order while distinguishing snapshots, characters and physical equipment instances', () => {
    const config = { ...defaultConfig(), characterKey: 'RaidenShogun', weaponId: 'w0' }
    const ids = ['a0', 'a1', 'a2', 'a3', 'a4']
    const key = buildEquipmentKey('snapshot', config, ids)
    expect(buildEquipmentKey('snapshot', config, [...ids].reverse())).toBe(key)
    expect(buildEquipmentKey('other', config, ids)).not.toBe(key)
    expect(buildEquipmentKey('snapshot', { ...config, characterKey: 'Lisa' }, ids)).not.toBe(key)
    expect(buildEquipmentKey('snapshot', { ...config, weaponId: 'w1' }, ids)).not.toBe(key)
    expect(buildEquipmentKey('snapshot', config, ['a5', ...ids.slice(1)])).not.toBe(key)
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
