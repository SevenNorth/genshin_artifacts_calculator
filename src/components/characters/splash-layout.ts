// Adapted from teyvat.me-tracker/share-card.ts. See THIRD_PARTY_NOTICES.md.
import { GI_CDN_HOST } from '@gdt/game-data/image-url'

const CARD_HEIGHT = 1080
export const CHARACTER_COLUMN = 700
export const SPLASH_LEFT = -660 - 0.075 * CHARACTER_COLUMN
/** The splash box's top: 20px above the card. */
export const SPLASH_TOP = -20

/** Characters whose splash moves by the same amount, in % (see SPLASH_NUDGE). */
const nudge = (down: number, keys: readonly string[], right = 0) =>
  keys.map((key) => [key, { down, right }] as const)

/**
 * The user's own fixes, by eye, for splashes that sit too high or off centre
 * on the card: `down` in % of the card's height (1080px; negative moves up),
 * `right` in % of the character column (700px; negative moves left). Every
 * Traveler (any element, either twin) takes `Traveler`'s.
 */
export const SPLASH_NUDGE: Readonly<Record<string, { down: number; right: number }>> =
  Object.fromEntries([
    ...nudge(-10, ['Mavuika', 'Nahida']),
    ...nudge(4, ['Prune']),
    ...nudge(5, [
      'Lauma',
      'Chasca',
      'Ineffa',
      'Collei',
      'KaedeharaKazuha',
      'Varesa',
      'Durin',
      'Jahoda',
      'Kaveh',
      'Arlecchino',
      'Nefer',
      'Ororon',
      'Dahlia',
      'Skirk',
      'Escoffier',
      'Ifa',
      'LanYan',
      'Zhongli',
      'Xilonen',
      'Mualani',
      'Tighnari',
      'Mika',
      'Kirara',
      'Faruzan',
      'Yelan',
      'YaeMiko',
      'Aloy',
      'Diluc',
      'KamisatoAyaka',
      'Keqing',
      'Rosaria',
      'Ganyu',
      'Ningguang',
      'Sucrose',
      'Xingqiu',
      'Xiangling',
      'Barbara',
      'Beidou',
      'Noelle',
      'Fischl',
    ]),
    ...nudge(6, ['Vesna']),
    ...nudge(7, ['Linnea', 'Dehya', 'Varka', 'Flins', 'Zibai', 'Emilie', 'Neuvillette']),
    ...nudge(8, [
      'Lohen',
      'Kachina',
      'RaidenShogun',
      'KujouSara',
      'Razor',
      'Jean',
      'Mona',
      'Lisa',
      'Kaeya',
    ]),
    ...nudge(8, ['Yanfei'], 7),
    ...nudge(5, ['HuTao'], -3),
    ...nudge(4, ['Manekin', 'Manekina'], -4),
    ...nudge(25, ['Traveler']),
  ])
/**
 * Uncut wish art for the characters whose game wish image (2048×1024) is cut
 * where the card shows it: the Genshin Impact Fandom wiki's "Character Full
 * Wish Artwork" (the client has no uncut version), hosted on gi-cdn as
 * `FullWish_<Key>`. Each is placed over the game art's frame so the
 * character sits exactly where the game art put it (and its nudge still
 * applies): `scale` game pixels per wiki pixel, its top-left at (`x`, `y`)
 * in game pixels. Fitted by matching features between the two images
 * (SIFT + RANSAC, no rotation; 2026-10-09). Columbina, Zibai and Lohen are
 * cut too, but the wiki's art is the same frame as the game's.
 */
export const SPLASH_FULL: Readonly<
  Record<string, { width: number; height: number; scale: number; x: number; y: number }>
> = {
  Mavuika: { width: 1280, height: 1280, scale: 1.42819, x: 139.48, y: -312.45 },
  Arlecchino: { width: 1460, height: 1120, scale: 1.23159, x: 171.81, y: -255.22 },
  Mualani: { width: 1280, height: 1280, scale: 1.04168, x: 289.94, y: -147.86 },
  Chiori: { width: 1280, height: 1280, scale: 1.08397, x: 333.66, y: -145.96 },
  Citlali: { width: 1280, height: 1280, scale: 1.01251, x: 366.99, y: -129.98 },
  Xianyun: { width: 1280, height: 1280, scale: 1.15153, x: 260.91, y: -161.4 },
}

/** The splash box's px per game wish-art px (the 2048×1024 art fills the 2200×1100 box). */
export const SPLASH_BOX_SCALE = 2200 / 2048
/** Where a character's splash box goes on the card (px): the shared spot plus its nudge. */
export function splashPlace(characterKey: string): { left: number; top: number } {
  const key = characterKey.startsWith('Traveler') ? 'Traveler' : characterKey
  const n = SPLASH_NUDGE[key]
  return {
    left: SPLASH_LEFT + ((n?.right ?? 0) / 100) * CHARACTER_COLUMN,
    top: SPLASH_TOP + ((n?.down ?? 0) / 100) * CARD_HEIGHT,
  }
}

// Convert the upstream 1920 x 1080 design coordinates to a responsive art layer.
export function splashLayout(key: string, useFull: boolean) {
  const { left, top } = splashPlace(key)
  const full = useFull && SPLASH_FULL[key]
  const scale = SPLASH_BOX_SCALE
  return {
    src: full ? `${GI_CDN_HOST}FullWish_${key}.webp` : '',
    style: {
      left: `${((left + (full ? full.x * scale : 0)) / 1920) * 100}%`,
      top: `${((top + (full ? full.y * scale : 0)) / CARD_HEIGHT) * 100}%`,
      width: `${((full ? full.width * full.scale * scale : 2200) / 1920) * 100}%`,
      height: `${((full ? full.height * full.scale * scale : 1100) / CARD_HEIGHT) * 100}%`,
    },
  }
}
