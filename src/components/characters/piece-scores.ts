// Adapted from teyvat.me-tracker's crit-tiers.ts and share-card-model.ts.
import type { Artifact } from '../../domain/types'

const colors = ['#cbd5e1', '#93c5fd', '#d8b4fe', '#fdba74', '#fde047', '#67e8f9', '#fca5a5']

export function pieceScores(piece: Artifact, cv: number, rv: number) {
  const critCirclet =
    piece.slotKey === 'circlet' && ['critRate_', 'critDMG_'].includes(piece.mainStatKey)
  // The reference adjusts only the colour tier for a CRIT circlet, never its displayed CV.
  const adjusted = Math.round((cv + (critCirclet ? 7.77 : 0)) * 10) / 10
  const cvTier =
    piece.rarity === 5 && cv > 0
      ? [15, 25, 35, 45, 50, 54.4].filter((n) => adjusted >= n).length
      : 0
  const rvTier =
    piece.rarity === 5 ? [350, 450, 550, 650, 750, 900].filter((n) => rv >= n).length : 0
  return {
    cv: cv.toFixed(1),
    rv,
    cvColor: cvTier === 0 && cv > 0 ? '#fff' : colors[cvTier],
    rvColor: colors[rvTier],
  }
}
