import { getDisplayLocale, type Locale } from './locale'

export interface NameParts {
  givenNames: string
  surname1: string
  surname2: string
  nickname?: string | null
}

const FALLBACK_NAMES: Record<Locale, { unknown: string, unnamed: string }> = {
  es: { unknown: 'Desconocido', unnamed: 'Sin nombre' },
  en: { unknown: 'Unknown', unnamed: 'Unnamed' }
}

/** "Manuel García Álvarez", or "Sin nombre" / "Unnamed" when everything is empty. */
export function displayName(p: NameParts | null | undefined, locale: Locale = getDisplayLocale()): string {
  if (!p) return FALLBACK_NAMES[locale].unknown
  const name = [p.givenNames, p.surname1, p.surname2].map(s => s?.trim()).filter(Boolean).join(' ')
  return name || FALLBACK_NAMES[locale].unnamed
}

export function surnames(p: NameParts): string {
  return [p.surname1, p.surname2].map(s => s?.trim()).filter(Boolean).join(' ')
}

export function initials(p: NameParts): string {
  const first = p.givenNames.trim()[0] ?? ''
  const last = p.surname1.trim()[0] ?? ''
  return (first + last).toUpperCase() || '?'
}

/** Lowercase without accents, for accent-insensitive search ("alvarez" finds "Álvarez"). */
export function foldText(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
}

/** True when every word of the query appears in the person's names (any order, accent-insensitive). */
export function matchesQuery(p: NameParts, query: string, extra: string[] = []): boolean {
  const haystack = foldText([p.givenNames, p.surname1, p.surname2, p.nickname ?? '', ...extra].join(' '))
  return foldText(query).split(/\s+/).filter(Boolean).every(word => haystack.includes(word))
}

/** Sort by surnames first, Spanish style (also fine for English names). */
export function compareByName(a: NameParts, b: NameParts): number {
  const key = (p: NameParts) => foldText(`${p.surname1} ${p.surname2} ${p.givenNames}`)
  return key(a).localeCompare(key(b), 'es')
}
