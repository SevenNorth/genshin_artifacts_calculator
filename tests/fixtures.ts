import type { Artifact, Inventory } from '../src/domain/types'
import { SLOTS } from '../src/domain/types'
export function inventoryFixture(perSlot = 3): Inventory {
  const main = ['hp', 'atk', 'atk_', 'electro_dmg_', 'critRate_']
  return {
    characters: [{ key: 'RaidenShogun', level: 90, ascension: 6, constellation: 0 }],
    weapons: [
      {
        id: 'w0',
        key: 'EngulfingLightning',
        level: 90,
        ascension: 6,
        refinement: 1,
        location: 'RaidenShogun',
        lock: true,
      },
    ],
    artifacts: SLOTS.flatMap((slotKey, slot) =>
      Array.from(
        { length: perSlot },
        (_, n): Artifact => ({
          id: `${slot}-${n}`,
          setKey: n % 2 ? 'GladiatorsFinale' : 'EmblemOfSeveredFate',
          slotKey,
          rarity: 5,
          level: n % 3 === 2 ? 16 : 20,
          mainStatKey: main[slot]!,
          substats: [
            { key: 'critDMG_', value: 7.8 + n * 7 },
            { key: 'enerRech_', value: 5.2 + n * 5 },
            { key: 'eleMas', value: 16 + n * 4 },
          ],
          location: n === 0 ? 'RaidenShogun' : n === 1 ? 'HuTao' : '',
          lock: false,
        }),
      ),
    ),
  }
}
