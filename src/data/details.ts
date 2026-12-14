/** Adapted from @gdt/game-data/details: load only the two supported languages. */
import { decodeDetails, detailShard, type Details } from '@gdt/game-data/details'
import type { DetailFile } from '@gdt/game-data/format'
import type { Locale } from '../i18n'

const files = import.meta.glob<{ default: DetailFile }>([
  '../../node_modules/@gdt/game-data/data/text/details/*-en.json',
  '../../node_modules/@gdt/game-data/data/text/details/*-zh-CN.json',
])
const cache = new Map<string, Promise<Details>>()
function chunk(key: string, lang: Locale) {
  const id = `${detailShard(key)}-${lang}`
  let found = cache.get(id)
  if (!found) {
    found = files[`../../node_modules/@gdt/game-data/data/text/details/${id}.json`]!().then(
      (module) => decodeDetails(module.default),
    )
    found.catch(() => cache.delete(id))
    cache.set(id, found)
  }
  return found
}
async function load<T>(read: (details: Details) => T | undefined, key: string, lang: Locale) {
  const found = read(await chunk(key, lang))
  return found ?? (lang === 'en' ? undefined : read(await chunk(key, 'en')))
}
export const characterDetail = (key: string, lang: Locale) =>
  load((details) => details.characters.get(key), key, lang)
export const weaponDetail = (key: string, lang: Locale) =>
  load((details) => details.weapons.get(key), key, lang)
export const setDetail = (key: string, lang: Locale) =>
  load((details) => details.sets.get(key), key, lang)
