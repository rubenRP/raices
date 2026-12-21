import type { PersonSummary, VitalSummary } from '../types/api'
import { formatFuzzyDate, fuzzyDateYear, qualifierAbbreviation } from './dates'
import { getDisplayLocale, type Locale } from './locale'

function yearLabel(v: VitalSummary | null, locale: Locale): string {
  if (!v?.date) return ''
  const year = fuzzyDateYear(v.date)
  if (year === null) return ''
  const q = v.date.qualifier
  if (q === 'exact') return String(year)
  // Estimated, calculated and ranges read as "about" next to a bare year.
  return `${qualifierAbbreviation(q === 'before' || q === 'after' ? q : 'about', locale)} ${year}`
}

/** "1730 – 1790", "h. 1750 –", "– 1802", "Vive"/"Living" for living people, or "" when nothing is known. */
export function lifeSpan(p: Pick<PersonSummary, 'birth' | 'death' | 'living'>, locale: Locale = getDisplayLocale()): string {
  const birth = yearLabel(p.birth, locale)
  const death = yearLabel(p.death, locale)
  if (p.living) return birth ? `${birth} –` : (locale === 'es' ? 'Vive' : 'Living')
  if (!birth && !death) return p.death ? '† ?' : ''
  return `${birth || '?'} – ${death || (p.death ? '†' : '?')}`
}

/** "12 mar 1890, Astorga" */
export function vitalLine(v: VitalSummary | null, locale: Locale = getDisplayLocale()): string {
  if (!v) return ''
  return [formatFuzzyDate(v.date, 'short', locale), v.placeName].filter(Boolean).join(', ')
}

const LIST_WORDS: Record<Locale, { and: string, more: (n: number) => string }> = {
  es: { and: 'y', more: n => `${n} más` },
  en: { and: 'and', more: n => `${n} more` }
}

/** "A", "A y B", "A, B y C"; past `max` items, "A, B y 2 más" ("A, B and 2 more" in English). */
export function joinList(items: string[], locale: Locale = getDisplayLocale(), max = Number.POSITIVE_INFINITY): string {
  const words = LIST_WORDS[locale]
  if (items.length <= 1) return items[0] ?? ''
  if (items.length > max) return `${items.slice(0, max - 1).join(', ')} ${words.and} ${words.more(items.length - max + 1)}`
  return `${items.slice(0, -1).join(', ')} ${words.and} ${items.at(-1)}`
}

export function formatBytes(bytes: number, locale: Locale = getDisplayLocale()): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  const megabytes = (bytes / 1024 / 1024).toFixed(1)
  return `${locale === 'es' ? megabytes.replace('.', ',') : megabytes} MB`
}

/** Image types every browser can show in an <img> (TIFF scans, for example, cannot). */
export function isBrowserImage(contentType: string): boolean {
  return /^image\/(png|jpe?g|gif|webp|avif|bmp)$/i.test(contentType)
}
