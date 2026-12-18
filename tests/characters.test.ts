import { afterEach, describe, expect, it } from 'vitest'
import { createSnapshot } from '../src/domain/import'
import {
  buildRoster,
  emptyFilters,
  filterCharacters,
  mainValue,
  sortCharacters,
} from '../src/data/characters'
import { characterDetail, setDetail, weaponDetail } from '../src/data/details'
import { characterWiki } from '../src/utils/wiki'
import { locale, t } from '../src/i18n'
import { gameName, icon } from '../src/data/game'
import { inventoryFixture } from './fixtures'

afterEach(() => {
  locale.value = 'zh-CN'
})

describe('character roster adaptation', () => {
  it('includes circlet main stats in artifact CRIT but only substats in CV', () => {
    const inventory = inventoryFixture(1)
    inventory.artifacts[0]!.substats.push({ key: 'critRate_', value: 3.9 })
    inventory.characters.push({ key: 'Amber', level: 1, ascension: 0, constellation: 0 })
    const [equipped, empty] = buildRoster(createSnapshot(inventory, 'synthetic.json'))
    expect(equipped).toMatchObject({ critRate: 35, critDmg: 39, cv: 46.8 })
    expect(empty).toMatchObject({ critRate: null, critDmg: null })
  })
  it('joins existing gear, preserves independent copies, and reads validated optional fields from raw data', () => {
    const inventory = inventoryFixture()
    const raw = {
      ...inventory,
      characters: [{ ...inventory.characters[0], talent: { auto: 2, skill: 9, burst: 10 } }],
      gi_characters: {
        RaidenShogun: { friendship: 10, exp: 0, friendshipExp: 0, obtainedAt: 1700000000 },
      },
    }
    const snapshot = createSnapshot(raw, 'synthetic.json')
    const before = structuredClone(snapshot)
    const [c] = buildRoster(snapshot)
    expect(c!.talent).toEqual({ auto: 2, skill: 9, burst: 10 })
    expect(c!.friendship).toBe(10)
    expect(c!.obtainedAt).toBe(1700000000000)
    expect(c!.weapon?.key).toBe('EngulfingLightning')
    expect(c!.artifacts).toHaveLength(5)
    expect(c!.gaps).toEqual([])
    expect(snapshot).toEqual(before)
    expect(snapshot.inventory.artifacts).toHaveLength(15)
  })

  it('leaves missing and malformed optional fields unknown instead of inventing levels', () => {
    const inventory = inventoryFixture()
    const [c] = buildRoster(
      createSnapshot(
        {
          ...inventory,
          characters: [{ ...inventory.characters[0], talent: { auto: 0, skill: '9', burst: 11 } }],
          gi_characters: { RaidenShogun: { friendship: 99, exp: -1, obtainedAt: 'yesterday' } },
        },
        'synthetic.json',
      ),
    )
    expect(c!.talent).toEqual({ auto: null, skill: null, burst: null })
    expect(c!.friendship).toBeNull()
    expect(c!.exp).toBeNull()
    expect(c!.obtainedAt).toBeNull()
    const list = [c!]
    expect(filterCharacters(list, { ...emptyFilters(), talents: 'below' })).toHaveLength(0)
    expect(filterCharacters(list, { ...emptyFilters(), talents: 'unknownTalents' })).toHaveLength(1)
  })

  it('joins plain Traveler equipment and hides friendship for characters that have none', () => {
    const inventory = inventoryFixture()
    inventory.characters[0]!.key = 'TravelerElectro'
    inventory.weapons[0]!.location = 'Traveler'
    inventory.artifacts.forEach((a) => {
      if (a.location === 'RaidenShogun') a.location = 'Traveler'
    })
    const [c] = buildRoster(
      createSnapshot(
        { ...inventory, gi_characters: { TravelerElectro: { friendship: 1 } } },
        'synthetic.json',
      ),
    )
    expect(c!.weapon?.key).toBe('EngulfingLightning')
    expect(c!.artifacts).toHaveLength(5)
    expect(c!.friendship).toBeNull()
  })

  it('hides both Manekins by default and keeps the Traveler in results and counts', () => {
    const inventory = inventoryFixture()
    inventory.characters = ['Manekin', 'Manekina', 'TravelerElectro'].map((key) => ({
      ...inventory.characters[0]!,
      key,
    }))
    const roster = buildRoster(createSnapshot(inventory, 'synthetic.json'))
    const filters = emptyFilters()
    for (const facet of [undefined, 'element', 'rarity'] as const) {
      expect(filterCharacters(roster, filters, facet).map((c) => c.key)).toEqual(['TravelerElectro'])
      expect(filterCharacters(roster, { ...filters, showManekins: true }, facet)).toHaveLength(3)
    }
  })

  it('combines filters and excludes only the requested facet when counting chips', () => {
    const inventory = inventoryFixture()
    inventory.characters.push({ key: 'HuTao', level: 80, ascension: 6, constellation: 1 })
    const roster = buildRoster(createSnapshot(inventory, 'synthetic.json'))
    const filters = {
      ...emptyFilters(),
      rarity: 5 as const,
      element: 'Pyro',
      weaponType: 'polearm',
    }
    expect(filterCharacters(roster, filters).map((c) => c.key)).toEqual(['HuTao'])
    expect(filterCharacters(roster, filters, 'element')).toHaveLength(2)
    expect(filterCharacters(roster, { ...filters, build: 'ready' })).toHaveLength(0)
    expect(
      filterCharacters(roster, { ...emptyFilters(), query: 'EngulfingLightning' }),
    ).toHaveLength(1)
    expect(
      filterCharacters(roster, {
        ...emptyFilters(),
        query: gameName('weapons', 'EngulfingLightning'),
      }),
    ).toHaveLength(1)
  })

  it('sorts both ways while keeping unknown values last and formats main-stat percentages correctly', () => {
    const roster = buildRoster(createSnapshot(inventoryFixture(), 'synthetic.json'))
    const a = { ...roster[0]!, key: 'a', friendship: 10 },
      b = { ...roster[0]!, key: 'b', friendship: null }
    expect(sortCharacters([a, b], 'friendship', true).map((c) => c.key)).toEqual(['a', 'b'])
    expect(sortCharacters([a, b], 'friendship', false).map((c) => c.key)).toEqual(['a', 'b'])
    expect(mainValue(roster[0]!.artifacts[4]!)).toBe('31.1%')
  })
})

describe('character localization and game descriptions', () => {
  it.each([
    ['character', 'Anastasya', '安娜丝塔夏', 'Anastasya'],
    ['character', 'Danica', '达妮卡', 'Danica'],
    ['weapon', 'BlazingLionfang', '炎烈狮牙', 'Blazing Lionfang'],
    ['weapon', 'Silverdawn', '银昼', 'Silverdawn'],
    ['weapon', 'TorrentsOfSpring', '春潮', 'Torrents of Spring'],
    ['artifact', 'EmpyreanSojourn', '遥天奉翠华引', 'Empyrean Sojourn'],
    ['artifact', 'EpochalAdvent', '肇史之遗', 'Epochal Advent'],
  ] as const)('resolves 7.3 names, image URLs and bilingual details: %s / %s', async (kind, key, name, englishName) => {
    const section = kind === 'character' ? 'characters' : kind === 'weapon' ? 'weapons' : 'sets'
    expect(gameName(section, key, 'zh-CN')).toBe(name)
    expect(gameName(section, key, 'en')).toBe(englishName)
    expect(icon(kind, key)).toMatch(/^https:\/\//)
    const load = kind === 'character' ? characterDetail : kind === 'weapon' ? weaponDetail : setDetail
    for (const lang of ['zh-CN', 'en'] as const) expect(await load(key, lang)).toBeDefined()
  })
  it('switches labels and names without changing the stable character key or Wiki destination', () => {
    const snapshot = createSnapshot(inventoryFixture(), 'synthetic.json')
    locale.value = 'en'
    const [c] = buildRoster(snapshot)
    expect(c!.key).toBe('RaidenShogun')
    expect(c!.name).toBe('Raiden Shogun')
    expect(t('optimizeCharacter', { name: c!.name })).toBe('Optimize Raiden Shogun')
    expect(characterWiki(c!.key)).toBe('https://genshin-impact.fandom.com/wiki/Raiden_Shogun')
    locale.value = 'zh-CN'
    expect(buildRoster(snapshot)[0]!.name).toBe('雷电将军')
    expect(characterWiki('TravelerElectro')).toBe('https://genshin-impact.fandom.com/wiki/Traveler')
  })
  it('loads Chinese and English talents, scaling, constellations, weapon and set descriptions', async () => {
    const [zh, en, weapon, set] = await Promise.all([
      characterDetail('RaidenShogun', 'zh-CN'),
      characterDetail('RaidenShogun', 'en'),
      weaponDetail('EngulfingLightning', 'zh-CN'),
      setDetail('EmblemOfSeveredFate', 'en'),
    ])
    expect(zh!.talents).toHaveLength(3)
    expect(zh!.constellations).toHaveLength(6)
    expect(zh!.talents[1]!.name).not.toBe(en!.talents[1]!.name)
    expect(zh!.attributes[1]!.length).toBeGreaterThan(0)
    expect(weapon!.refinements).toHaveLength(5)
    expect(set!.bonuses.map((b) => b.pieces)).toEqual([2, 4])
  })
})
