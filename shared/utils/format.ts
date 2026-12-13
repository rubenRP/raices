import type { PersonSummary, VitalSummary } from '../types/api'
import { formatFuzzyDate, fuzzyDateYear } from './dates'

function yearLabel(v: VitalSummary | null): string {
  if (!v?.date) return ''
  const year = fuzzyDateYear(v.date)
  if (year === null) return ''
  const q = v.date.qualifier
  if (q === 'exact') return String(year)
  if (q === 'before') return `ant. ${year}`
  if (q === 'after') return `desp. ${year}`
  return `h. ${year}`
}

/** "1730 – 1790", "h. 1750 –", "– 1802", "Vive" for living people, or "" when nothing is known. */
export function lifeSpan(p: Pick<PersonSummary, 'birth' | 'death' | 'living'>): string {
  const birth = yearLabel(p.birth)
  const death = yearLabel(p.death)
  if (p.living) return birth ? `${birth} –` : 'Vive'
  if (!birth && !death) return p.death ? '† ?' : ''
  return `${birth || '?'} – ${death || (p.death ? '†' : '?')}`
}

/** "12 mar 1890, Astorga" */
export function vitalLine(v: VitalSummary | null): string {
  if (!v) return ''
  return [formatFuzzyDate(v.date), v.placeName].filter(Boolean).join(', ')
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`
}

/** Image types every browser can show in an <img> (TIFF scans, for example, cannot). */
export function isBrowserImage(contentType: string): boolean {
  return /^image\/(png|jpe?g|gif|webp|avif|bmp)$/i.test(contentType)
}
