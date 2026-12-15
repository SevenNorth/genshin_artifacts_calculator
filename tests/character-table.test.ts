import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import CharacterTable from '../src/components/characters/CharacterTable.vue'
import { buildRoster } from '../src/data/characters'
import { createSnapshot } from '../src/domain/import'
import { inventoryFixture } from './fixtures'

describe('character data table', () => {
  const [character] = buildRoster(createSnapshot(inventoryFixture(1), 'synthetic.json'))

  it('renders the entire page in the supplied order without a second scroll container', async () => {
    const characters = Array.from({ length: 40 }, (_, i) => ({
      ...character!,
      key: `fixture-${i}`,
      name: `Fixture ${40 - i}`,
    }))
    const html = await renderToString(
      h(CharacterTable, {
        characters,
        friendship: false,
        sort: 'name',
        ascending: true,
      }),
    )
    expect(html.match(/scope="row"/g)).toHaveLength(40)
    expect(html.indexOf('Fixture 40')).toBeLessThan(html.indexOf('Fixture 20'))
    expect(html).toContain('aria-sort="ascending"')
    expect(html).not.toContain('data-slot="table-container"')
    expect(html.match(/scope="col"/g)).toHaveLength(10)
    expect(html.match(/<td\b/g)).toHaveLength(40 * 9)
  })

  it('keeps the friendship header and its cells aligned when friendship is available', async () => {
    const html = await renderToString(
      h(CharacterTable, {
        characters: [{ ...character!, friendship: 10 }],
        friendship: true,
        sort: 'friendship',
        ascending: false,
      }),
    )
    expect(html.match(/scope="col"/g)).toHaveLength(11)
    expect(html.match(/<td\b/g)).toHaveLength(10)
    expect(html).toContain('aria-sort="descending"')
  })
})
