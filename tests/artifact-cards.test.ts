// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { createApp, h, type App } from 'vue'
import ArtifactCard from '../src/components/ArtifactCard.vue'
import ArtifactInventoryCard from '../src/components/artifacts/ArtifactInventoryCard.vue'
import { buildArtifactRows } from '../src/data/artifacts'
import type { Artifact } from '../src/domain/types'
import { inventoryFixture } from './fixtures'

let app: App | undefined
afterEach(() => {
  app?.unmount()
  app = undefined
  document.body.innerHTML = ''
})

function mountCards(artifact: Artifact) {
  const row = buildArtifactRows([artifact])[0]!
  const host = document.createElement('div')
  document.body.append(host)
  app = createApp({ render: () => h('div', [
    h(ArtifactCard, { artifact, compact: true }),
    h(ArtifactInventoryCard, { row, still: true }),
  ]) })
  app.mount(host)
  return {
    result: host.querySelector('.artifact-card')!,
    inventory: host.querySelector('.relic-card')!,
  }
}

describe('artifact card roll counts', () => {
  it('shows only upgrades, leaves untouched stats blank and keeps the inventory tier bars', () => {
    const artifact: Artifact = {
      ...inventoryFixture(1).artifacts[0]!,
      level: 4,
      substats: [
        { key: 'critRate_', value: 7.8 },
        { key: 'critDMG_', value: 7.8 },
        { key: 'atk', value: 19 },
        { key: 'def', value: 23 },
      ],
    }
    const { result, inventory } = mountCards(artifact)
    for (const card of [result, inventory]) {
      expect([...card.querySelectorAll('.artifact-substat-count')].map((node) => node.textContent)).toEqual(['1', '', '', ''])
      expect(card.querySelectorAll('.artifact-substat-name')).toHaveLength(4)
      expect([...card.querySelectorAll('.artifact-substat-count')].every((node) => !node.hasAttribute('title'))).toBe(true)
    }
    expect([...inventory.querySelectorAll('.roll-bars')].map((node) => node.children.length)).toEqual([1, 0, 0, 0])
    expect([...result.querySelectorAll('.roll-bars')].map((node) => node.children.length)).toEqual([1, 0, 0, 0])
  })

  it('reserves the count position for hidden substats without inventing an activated roll', () => {
    const artifact: Artifact = {
      ...inventoryFixture(1).artifacts[0]!,
      level: 0,
      unactivatedSubstats: [{ key: 'atk', value: 19 }],
    }
    const { result, inventory } = mountCards(artifact)
    for (const card of [result, inventory]) {
      const hidden = card.querySelector('.artifact-unactivated-stat')!
      expect(hidden.querySelector('.artifact-substat-count')?.textContent).toBe('')
      expect(hidden.querySelector('.artifact-substat-name')).not.toBeNull()
    }
    expect(inventory.querySelector('.artifact-unactivated-stat .roll-bars')).toBeNull()
  })

  it('marks unavailable counts instead of assuming zero rolls', () => {
    const artifact: Artifact = {
      ...inventoryFixture(1).artifacts[0]!,
      substats: [{ key: 'def', value: 1 }],
    }
    const { result, inventory } = mountCards(artifact)
    for (const card of [result, inventory])
      expect(card.querySelector('.artifact-substat-count')?.textContent).toBe('?')
  })
})
