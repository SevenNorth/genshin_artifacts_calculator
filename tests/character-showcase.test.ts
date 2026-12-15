import { describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import { detailPlacement, useDetailTip } from '../src/components/characters/use-detail-tip'
import { pieceScores } from '../src/components/characters/piece-scores'
import { inferArtifactRolls } from '../src/data/artifact-rolls'
import { inventoryFixture } from './fixtures'

describe('character detail panels', () => {
  it('previews C1, pins it on click and restores it after hovering C2', () => {
    vi.useFakeTimers()
    const scope = effectScope()
    try {
      const { bindTip, tip, pinned } = scope.run(() => useDetailTip('details'))!
      const c1 = () => bindTip('constellation', 0)
      const c2 = bindTip('constellation', 1)
      const mouse = { pointerType: 'mouse', currentTarget: {} } as PointerEvent
      c1().onPointerenter(mouse)
      vi.advanceTimersByTime(120)
      expect(tip.value?.index).toBe(0)
      expect(pinned.value).toBeNull()
      c1().onClick(mouse)
      c1().onPointerleave()
      expect(c1()['aria-expanded']).toBe(true)
      c2.onPointerenter(mouse)
      vi.advanceTimersByTime(120)
      expect(tip.value?.index).toBe(1)
      c2.onPointerleave()
      expect(tip.value?.index).toBe(0)
      c1().onClick(mouse)
      expect(tip.value).toBeNull()
    } finally {
      scope.stop()
      vi.useRealTimers()
    }
  })

  it('prefers left/start for artifacts and right/start for constellations', () => {
    expect(detailPlacement('piece')).toEqual({ side: 'left', align: 'start' })
    expect(detailPlacement('constellation')).toEqual({ side: 'right', align: 'start' })
    expect(detailPlacement('talent')).toEqual({ side: 'bottom', align: 'center' })
  })

  it('cancels pending previews when the scope is disposed', () => {
    vi.useFakeTimers()
    const scope = effectScope()
    try {
      const { bindTip, tip } = scope.run(() => useDetailTip('details'))!
      bindTip('talent').onPointerenter({ pointerType: 'mouse', currentTarget: {} } as PointerEvent)
      scope.stop()
      vi.advanceTimersByTime(120)
      expect(tip.value).toBeNull()
    } finally {
      scope.stop()
      vi.useRealTimers()
    }
  })
})

describe('equipped artifact details', () => {
  it('matches flat and percent rolls for a five-star piece upgraded once', () => {
    const piece = inventoryFixture(1).artifacts[0]!
    const rolls = inferArtifactRolls({
      ...piece,
      level: 4,
      substats: [
        { key: 'critRate_', value: 7.8 },
        { key: 'atk', value: 14 },
        { key: 'critDMG_', value: 7.8 },
        { key: 'enerRech_', value: 6.5 },
      ],
    })
    expect(rolls.map((line) => line.map((r) => r.quality))).toEqual([[4, 4], [1], [4], [4]])
    expect(rolls[0]![0]!.value).toBeCloseTo(3.89)
    expect(rolls[1]![0]!.value).toBeCloseTo(13.62)
  })

  it('does not fabricate a tier for a substat that cannot be explained', () => {
    const piece = inventoryFixture(1).artifacts[0]!
    expect(inferArtifactRolls({ ...piece, substats: [{ key: 'atk', value: 999 }] })).toEqual([[]])
  })

  it('applies the crit circlet adjustment to the colour only', () => {
    const piece = inventoryFixture(1).artifacts[0]!
    const circlet = pieceScores({ ...piece, slotKey: 'circlet', mainStatKey: 'critRate_' }, 20, 760)
    expect(circlet.cvColor).toBe(pieceScores(piece, 27.8, 760).cvColor)
    expect(circlet.cv).toBe('20.0')
  })
})
