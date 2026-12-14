import { describe, expect, it, vi } from 'vitest'
import { effectScope } from 'vue'
import { tipPosition, useDetailTip } from '../src/components/characters/use-detail-tip'
import { pieceScores } from '../src/components/characters/piece-scores'
import { inferArtifactRolls } from '../src/data/artifact-rolls'
import { inventoryFixture } from './fixtures'

describe('character detail panels', () => {
  it('previews C1, pins it on click and restores it after hovering C2', () => {
    vi.useFakeTimers()
    const scope = effectScope()
    try {
      const { bindTip, tip, pinned } = scope.run(useDetailTip)!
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

  it('puts the skill preview above the bottom-left trigger and keeps it on screen', () => {
    const box = { left: 157, right: 229, width: 72, top: 641, bottom: 735 }
    const panel = tipPosition(box, 'talent', 352, 520, 1634, 832)
    expect(panel.left + 176).toBe(193)
    expect(panel.top + 520).toBe(box.top - 8)
  })

  it('places a constellation on the right and the last artifact on the left', () => {
    const box = { left: 500, right: 554, width: 54, top: 225, bottom: 279 }
    expect(tipPosition(box, 'constellation', 352, 330, 1400, 840).left).toBe(562)
    const piece = { left: 960, right: 1300, width: 340, top: 620, bottom: 740 }
    const panel = tipPosition(piece, 'piece', 352, 580, 1400, 840)
    expect(panel.left + 352).toBe(piece.left - 8)
    expect(panel.top + 580).toBe(832)
  })

  it('keeps artifact details to the left even on wide screens, aligned with the card', () => {
    const piece = { left: 905, right: 1248, width: 343, top: 122, bottom: 243 }
    const panel = tipPosition(piece, 'piece', 396, 588, 1920, 945)
    expect(panel.left).toBe(501)
    expect(panel.top).toBe(piece.top)
  })

  it('uses the right side when an artifact has no room on the left', () => {
    const piece = { left: 50, right: 390, width: 340, top: 100, bottom: 220 }
    expect(tipPosition(piece, 'piece', 396, 500, 900, 800).left).toBe(398)
  })

  it('fits a long preview above the trigger when neither side fits', () => {
    const box = { left: 20, right: 340, width: 320, top: 500, bottom: 612 }
    const panel = tipPosition(box, 'piece', 344, 800, 360, 640)
    expect(panel.left).toBe(8)
    expect(panel.top).toBe(8)
    expect(panel.top + panel.maxHeight).toBeLessThanOrEqual(box.top - 8)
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
