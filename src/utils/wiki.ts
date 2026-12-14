/** Adapted from teyvat.me-tracker's lib/wiki.ts; see THIRD_PARTY_NOTICES.md. */
import english from '@gdt/game-data/data/text/names-en.json'

export function characterWiki(key: string): string {
  const title = key.startsWith('Traveler')
    ? 'Traveler'
    : ((english.characters as Record<string, string>)[key] ??
      key.replace(/([a-z])([A-Z])/g, '$1 $2'))
  const path = encodeURIComponent(title.trim().replace(/ /g, '_'))
    .replace(/%3A/g, ':')
    .replace(/%2C/g, ',')
    .replace(/%2F/g, '/')
  return `https://genshin-impact.fandom.com/wiki/${path}`
}
