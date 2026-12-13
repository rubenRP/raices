import type { PlaceWithCounts } from '#shared/types/api'

export function usePlaces() {
  const { data, pending, refresh } = useApiData<PlaceWithCounts[]>('places', '/api/places', () => [])
  return { places: data, pending, refresh }
}

/** "San Andrés de las Puentes (Torre del Bierzo, León)" */
export function placeLabel(p: { name: string, municipality?: string | null, province?: string | null }): string {
  const extra = [p.municipality, p.province].filter(v => v && v !== p.name)
  return extra.length ? `${p.name} (${extra.join(', ')})` : p.name
}
