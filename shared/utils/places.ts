import { foldText } from './names'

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
 * Whether two records name the same place: same name and country (accents and case ignored), and
 * the same municipality and province wherever both records have one. A place saved by hand with
 * only a name matches a suggestion that adds the municipality and province.
 */
export function isSamePlace(a: PlaceParts, b: PlaceParts): boolean {
  if (foldText(a.name) !== foldText(b.name)) return false
  if (foldText(a.country || 'España') !== foldText(b.country || 'España')) return false
  const [ma, mb] = [municipalityOf(a), municipalityOf(b)]
  if (ma && mb && ma !== mb) return false
  const [pa, pb] = [foldText(a.province ?? ''), foldText(b.province ?? '')]
  return !(pa && pb && pa !== pb)
}
