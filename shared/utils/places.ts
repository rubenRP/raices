import type { Locale } from './locale'
import { foldText } from './names'

/** Country of new places when the user has not chosen one: Spain in Spanish, none in English. */
const DEFAULT_COUNTRY: Record<Locale, string> = { es: 'España', en: '' }

/**
 * Country of places entered without one: the «País por defecto» setting, or the language's
 * default while it is unset (null). An empty setting means no default country.
 */
export function resolveDefaultCountry(setting: string | null | undefined, locale: Locale): string {
  return setting ?? DEFAULT_COUNTRY[locale]
}

/** Whether a place's country goes without saying: blank or the default country. */
export function isDefaultCountry(country: string | null | undefined, defaultCountry: string): boolean {
  return !country || foldText(country) === foldText(defaultCountry)
}

interface PlaceParts {
  name: string
  municipality?: string | null
  province?: string | null
  country?: string | null
}

/** "Torre del Bierzo" as a village and as a municipality is the same place for a family tree. */
function municipalityOf(p: PlaceParts): string {
  const municipality = foldText(p.municipality ?? '')
  return municipality === foldText(p.name) ? '' : municipality
}

/**
 * Whether two records name the same place: same name (accents and case ignored), and the same
 * country, municipality and province wherever both records have one. A blank country stands for
 * `defaultCountry`. A place saved by hand with only a name matches a suggestion that adds the
 * municipality and province.
 */
export function isSamePlace(a: PlaceParts, b: PlaceParts, defaultCountry = ''): boolean {
  if (foldText(a.name) !== foldText(b.name)) return false
  const [ca, cb] = [foldText(a.country || defaultCountry), foldText(b.country || defaultCountry)]
  if (ca && cb && ca !== cb) return false
  const [ma, mb] = [municipalityOf(a), municipalityOf(b)]
  if (ma && mb && ma !== mb) return false
  const [pa, pb] = [foldText(a.province ?? ''), foldText(b.province ?? '')]
  return !(pa && pb && pa !== pb)
}
