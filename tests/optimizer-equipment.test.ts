// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp, h, nextTick, reactive, type App } from 'vue'
import OptimizerEquipment from '../src/components/optimizer/OptimizerEquipment.vue'
import { defaultConfig } from '../src/domain/types'
import { inventoryFixture } from './fixtures'

let app: App | undefined
afterEach(() => {
  app?.unmount()
  app = undefined
  document.body.innerHTML = ''
})
async function mountPicker() {
  const inventory = reactive(inventoryFixture(1))
  const character = inventory.characters[0]!
  inventory.characters.push(
    { ...character, key: 'Lisa' },
    { ...character, key: 'Diluc' },
    { ...character, key: 'Xiangling' },
    { ...character, key: 'Kaeya' },
  )
  const weapon = inventory.weapons[0]!
  inventory.weapons.push(
    { ...weapon, id: 'catch-a', key: 'TheCatch', refinement: 5 },
    { ...weapon, id: 'catch-b', key: 'TheCatch', refinement: 1, level: 40 },
    { ...weapon, id: 'tassel', key: 'BlackTassel' },
    { ...weapon, id: 'sword', key: 'PrototypeRancour', location: 'Kaeya' },
  )
  const config = reactive({ ...defaultConfig(), characterKey: 'RaidenShogun', weaponId: weapon.id })
  const model = reactive({ inventory })
  const host = document.createElement('div')
  document.body.append(host)
  app = createApp({ render: () => h(OptimizerEquipment, { inventory: model.inventory, config }) })
  app.mount(host)
  await nextTick()
  return { inventory, config, model }
}
function button(label: string) {
  const item = [...document.querySelectorAll<HTMLButtonElement>('button')].find(
    (b) => b.getAttribute('aria-label') === label || b.textContent?.trim() === label,
  )
  expect(item, `Missing ${label}`).toBeDefined()
  return item!
}
function characterCards() {
  return document.querySelectorAll('[aria-label="角色卡片"] button')
}
function weaponIds() {
  return [...document.querySelectorAll<HTMLElement>('[data-weapon-id]')].map(
    (b) => b.dataset.weaponId,
  )
}

describe('optimizer equipment cards', () => {
  it('displays character level and constellation and sorts both ways without changing selection', async () => {
    const { inventory, config } = await mountPicker()
    const levels = [90, 40, 80, 90, 60]
    const constellations = [0, 4, 1, 6, 2]
    inventory.characters.forEach((character, index) => {
      character.level = levels[index]!
      character.constellation = constellations[index]!
    })
    await nextTick()
    const order = () =>
      [...document.querySelectorAll<HTMLElement>('[data-character-key]')].map(
        (card) => card.dataset.characterKey,
      )
    const inventoryOrder = inventory.characters.map((character) => character.key)
    expect(order()).toEqual(['RaidenShogun', 'Xiangling', 'Diluc', 'Kaeya', 'Lisa'])
    const lisa = document.querySelector('[data-character-key="Lisa"]')!
    expect(lisa.querySelector('.optimizer-character-constellation')?.textContent).toBe('4')
    expect(lisa.querySelector('.optimizer-character-level')?.textContent).toBe('Lv. 40')
    expect(
      document.querySelector('.optimizer-selected-icon .optimizer-character-constellation')
        ?.textContent,
    ).toBe('0')
    button('角色改为升序').click()
    await nextTick()
    expect(order()).toEqual(['Lisa', 'Kaeya', 'Diluc', 'RaidenShogun', 'Xiangling'])
    document
      .getElementById('optimizer-character-sort')!
      .dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
      )
    await vi.waitFor(() =>
      expect(
        [...document.querySelectorAll('[role="option"]')].some(
          (item) => item.textContent?.trim() === '命座',
        ),
      ).toBe(true),
    )
    ;[...document.querySelectorAll<HTMLElement>('[role="option"]')]
      .find((item) => item.textContent?.trim() === '命座')!
      .click()
    await vi.waitFor(() =>
      expect(order()).toEqual(['RaidenShogun', 'Diluc', 'Kaeya', 'Lisa', 'Xiangling']),
    )
    button('角色改为降序').click()
    await nextTick()
    expect(order()).toEqual(['Xiangling', 'Lisa', 'Kaeya', 'Diluc', 'RaidenShogun'])
    expect(config.characterKey).toBe('RaidenShogun')
    expect(inventory.characters.map((character) => character.key)).toEqual(inventoryOrder)
  })
  it('sorts by level or refinement in both directions without changing selection or inventory order', async () => {
    const { inventory, config } = await mountPicker()
    const inventoryOrder = inventory.weapons.map((weapon) => weapon.id)
    expect(weaponIds()).toEqual(['w0', 'catch-a', 'tassel', 'catch-b'])
    button('武器改为升序').click()
    await nextTick()
    expect(weaponIds()).toEqual(['catch-b', 'w0', 'catch-a', 'tassel'])
    document
      .getElementById('optimizer-weapon-sort')!
      .dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
      )
    await vi.waitFor(() =>
      expect(
        [...document.querySelectorAll('[role="option"]')].some(
          (item) => item.textContent?.trim() === '精炼',
        ),
      ).toBe(true),
    )
    ;[...document.querySelectorAll<HTMLElement>('[role="option"]')]
      .find((item) => item.textContent?.trim() === '精炼')!
      .click()
    await vi.waitFor(() => expect(weaponIds()).toEqual(['w0', 'catch-b', 'tassel', 'catch-a']))
    button('武器改为降序').click()
    await nextTick()
    expect(weaponIds()).toEqual(['catch-a', 'w0', 'catch-b', 'tassel'])
    expect(config.weaponId).toBe('w0')
    expect(inventory.weapons.map((weapon) => weapon.id)).toEqual(inventoryOrder)
  })
  it('combines element and rarity filters without changing selection and restores the full roster', async () => {
    const { config } = await mountPicker()
    expect(characterCards()).toHaveLength(5)
    expect(
      document
        .querySelector(
          '.optimizer-equipment-column[aria-label="选择角色"] .optimizer-selected-icon',
        )
        ?.getAttribute('aria-label'),
    ).toBe('当前角色：雷电将军')
    expect(
      [...document.querySelectorAll('.optimizer-equipment-heading')].every(
        (header) => !/\d+\s*\/\s*\d+/.test(header.textContent ?? ''),
      ),
    ).toBe(true)
    button('筛选火元素角色').click()
    await nextTick()
    expect(characterCards()).toHaveLength(2)
    button('筛选4星角色').click()
    await nextTick()
    expect(characterCards()).toHaveLength(1)
    expect(characterCards()[0]?.getAttribute('aria-label')).toBe('选择角色 香菱')
    expect(config.characterKey).toBe('RaidenShogun')
    button('清除角色筛选').click()
    await nextTick()
    expect(characterCards()).toHaveLength(5)
    expect(
      document.querySelector('[aria-label="选择角色 雷电将军"]')?.getAttribute('aria-pressed'),
    ).toBe('true')
  })
  it('limits weapons by character type and filters three, four and five stars without deduplicating instances', async () => {
    const { config } = await mountPicker()
    expect(weaponIds()).toEqual(['w0', 'catch-a', 'tassel', 'catch-b'])
    button('筛选4星武器').click()
    await nextTick()
    expect(weaponIds()).toEqual(['catch-a', 'catch-b'])
    document.querySelector<HTMLButtonElement>('[data-weapon-id="catch-b"]')!.click()
    await nextTick()
    expect(config.weaponId).toBe('catch-b')
    button('筛选3星武器').click()
    await nextTick()
    expect(weaponIds()).toEqual(['tassel'])
    expect(config.weaponId).toBe('catch-b')
    button('筛选5星武器').click()
    await nextTick()
    expect(weaponIds()).toEqual(['w0'])
  })
  it('changes compatible inventory on character selection and clears an incompatible equipped weapon', async () => {
    const { config } = await mountPicker()
    button('选择角色 丽莎').click()
    await nextTick()
    expect(config.characterKey).toBe('Lisa')
    expect(
      document
        .querySelector(
          '.optimizer-equipment-column[aria-label="选择角色"] .optimizer-selected-icon',
        )
        ?.getAttribute('aria-label'),
    ).toBe('当前角色：丽莎')
    expect(config.weaponId).toBe('')
    expect(
      document
        .querySelector(
          '.optimizer-equipment-column[aria-label="选择武器"] .optimizer-selected-icon',
        )
        ?.getAttribute('aria-label'),
    ).toBe('当前武器：不装备武器')
    expect(weaponIds()).toEqual([])
    expect(document.body.textContent).toContain('没有符合筛选的武器')
    button('选择角色 凯亚').click()
    await nextTick()
    expect(weaponIds()).toEqual(['sword'])
    button('不装备武器').click()
    expect(config.weaponId).toBe('')
  })
  it('resets local filters for a replacement snapshot inventory', async () => {
    const { inventory, config, model } = await mountPicker()
    button('筛选冰元素角色').click()
    button('筛选3星武器').click()
    await nextTick()
    expect(characterCards()).toHaveLength(1)
    inventory.characters.push({ ...inventory.characters[0]!, key: 'Amber' })
    await nextTick()
    expect(characterCards()).toHaveLength(1)
    expect(config.characterKey).toBe('RaidenShogun')
    expect(weaponIds()).toEqual(['tassel'])
    model.inventory = inventoryFixture(1)
    await nextTick()
    expect(characterCards()).toHaveLength(1)
    expect(weaponIds()).toEqual(['w0'])
    expect(button('筛选冰元素角色').getAttribute('aria-pressed')).toBe('false')
  })
})
