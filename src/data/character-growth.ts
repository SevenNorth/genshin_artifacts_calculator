import { shallowRef } from 'vue'

export interface CharacterGrowth {
  characterExp: number[]
  friendshipExp?: number[]
  boosts: Map<string, { c3: string; c5: string }>
}
export const characterGrowth = shallowRef<CharacterGrowth>()
let pending: Promise<void> | undefined
export function loadCharacterGrowth(): Promise<void> {
  if (!pending) {
    pending = import('@gdt/game-data/data/planner.json')
      .then(({ default: planner }) => {
        characterGrowth.value = {
          characterExp: planner.characterExp,
          friendshipExp: planner.friendshipExp,
          boosts: new Map(
            planner.characters.map((row) => [
              String(row[0]),
              { c3: String(row[9] ?? ''), c5: String(row[10] ?? '') },
            ]),
          ),
        }
      })
      .catch((error: unknown) => {
        pending = undefined
        throw error
      })
  }
  return pending
}
