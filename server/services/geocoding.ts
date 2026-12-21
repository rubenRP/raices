import type { PlaceSuggestion, PlaceSuggestionKind } from '../../shared/types/api'
import { enumLabel } from '../../shared/utils/labels'
import type { Locale } from '../../shared/utils/locale'
import { isSamePlace } from '../../shared/utils/places'
import { appError } from '../utils/errors'

/**
 * Place search for the place selector:
 * - CartoCiudad (IGN / Catastro, Spanish government): every Spanish village, municipality and
 *   landmark (churches, cemeteries…), with its municipality and province. Free, no key.
 * - Photon (komoot, OpenStreetMap): worldwide search-as-you-type, for places outside Spain.
 *   (Nominatim's usage policy forbids autocomplete, Photon is built for it.)
 * Only the text typed in the selector is sent to them.
 */

/** GET a JSON URL with a query string. Injected so tests run without the network. */
export type Fetcher = <T>(url: string, query: Record<string, string | number | string[]>) => Promise<T>

const CARTOCIUDAD = 'https://www.cartociudad.es/geocoder/api/geocoder'
const PHOTON = 'https://photon.komoot.io/api/'

/** Streets, roads, postcodes, cadastral refs, shops… are not places of a family history. */
const CARTOCIUDAD_SKIP = 'callejero,carretera,portal,codpost,refcatastral,expendeduria,punto_recarga_electrica,ngbe'
const PHOTON_LAYERS = ['city', 'locality', 'district', 'county', 'state', 'country']

export interface CartoCiudadCandidate {
  id: string
  type: string
  address: string | null
  muni: string | null
  province: string | null
  poblacion: string | null
  lat: number | null
  lng: number | null
}

interface PhotonFeature {
  geometry: { coordinates: [number, number] }
  properties: {
    osm_type?: string
    osm_id?: number
    type?: string
    name?: string
    city?: string
    county?: string
    state?: string
    country?: string
    countrycode?: string
  }
}

export interface PhotonResponse {
  features?: PhotonFeature[]
}

/**
 * Landmarks worth offering in a family history, by the first word of their name ("Iglesia de San
 * Andrés" → "Iglesia"). The rest of the topographic base (town halls, sewage plants, stations,
 * campsites…) is left out.
 */
const LANDMARK_KINDS = [
  'Iglesia', 'Ermita', 'Cementerio', 'Capilla', 'Santuario', 'Monasterio', 'Convento', 'Catedral',
  'Basílica', 'Colegiata', 'Abadía', 'Castillo', 'Palacio', 'Molino', 'Mina', 'Despoblado',
  'Caserío', 'Cortijo', 'Masía', 'Venta', 'Barrio'
]

const PHOTON_KINDS: Record<string, PlaceSuggestionKind> = {
  city: 'locality',
  locality: 'locality',
  district: 'district',
  county: 'county',
  state: 'region',
  country: 'country'
}

function coordinate(value: number | null | undefined): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value !== 0 ? value : null
}

/** "Cementerio de X (Torre del Bierzo)" → "Cementerio de X"; "Iglesia de X, Aldea (Muni)" → "Iglesia de X". */
function landmarkName(address: string): string {
  return address.replace(/\s*\([^)]*\)\s*$/, '').split(', ')[0]!.trim()
}

export function fromCartoCiudad(c: CartoCiudadCandidate, locale: Locale): PlaceSuggestion | null {
  const kind = (k: PlaceSuggestionKind) => enumLabel('placeKind', k, locale)
  const base = {
    ref: `cartociudad:${c.type}:${c.id}`,
    source: 'cartociudad' as const,
    municipality: c.muni || null,
    province: c.province || null,
    country: 'España',
    detail: null as string | null,
    latitude: coordinate(c.lat),
    longitude: coordinate(c.lng)
  }
  switch (c.type) {
    case 'poblacion': {
      const name = c.poblacion || c.address?.split(', ')[0]
      return name ? { ...base, kind: kind('village'), name } : null
    }
    case 'Municipio':
      return c.muni ? { ...base, kind: kind('municipality'), name: c.muni } : null
    case 'provincia':
      return c.province ? { ...base, kind: kind('province'), name: c.province, municipality: null } : null
    case 'toponimo': {
      // Only the national topographic base (BTN): churches, cemeteries, hamlets, bridges…
      // The rest (SEIG_…) are services such as schools or associations.
      if (!c.id.startsWith('BTN_') || !c.address) return null
      const name = landmarkName(c.address)
      const landmark = LANDMARK_KINDS.find(k => name.startsWith(`${k} `))
      return landmark ? { ...base, kind: landmark, name, detail: c.address !== name ? c.address : null } : null
    }
    default:
      return null
  }
}

export function fromPhoton(f: PhotonFeature, locale: Locale): PlaceSuggestion | null {
  const p = f.properties
  const [longitude, latitude] = f.geometry.coordinates
  if (!p.name || !p.osm_type || !p.osm_id) return null
  const municipality = p.city && p.city !== p.name ? p.city : null
  const province = p.type === 'state' ? null : (p.state ?? p.county ?? null)
  return {
    ref: `photon:${p.osm_type}${p.osm_id}`,
    source: 'photon',
    kind: enumLabel('placeKind', PHOTON_KINDS[p.type ?? ''] ?? 'place', locale),
    name: p.name,
    municipality,
    province: province !== p.name ? province : null,
    country: p.country ?? p.countrycode ?? '',
    detail: null,
    latitude: coordinate(latitude),
    longitude: coordinate(longitude)
  }
}

function dedupe(list: PlaceSuggestion[]): PlaceSuggestion[] {
  const out: PlaceSuggestion[] = []
  for (const s of list) {
    if (!out.some(o => isSamePlace(o, s))) out.push(s)
  }
  return out
}

/**
 * Suggestions for a typed place name: Spanish places from CartoCiudad first, then places abroad
 * from Photon (Spanish ones from Photon only when CartoCiudad found nothing or is down).
 */
export async function searchPlaces(q: string, fetcher: Fetcher, locale: Locale): Promise<PlaceSuggestion[]> {
  const [carto, photon] = await Promise.allSettled([
    fetcher<CartoCiudadCandidate[]>(`${CARTOCIUDAD}/candidates`, { q, limit: 15, no_process: CARTOCIUDAD_SKIP }),
    fetcher<PhotonResponse>(PHOTON, { q, limit: 8, layer: PHOTON_LAYERS })
  ])
  if (carto.status === 'rejected' && photon.status === 'rejected') {
    throw appError(502, 'geocoderUnavailable')
  }
  const spanish = carto.status === 'fulfilled' && Array.isArray(carto.value)
    ? dedupe(carto.value.map(c => fromCartoCiudad(c, locale)).filter(s => s !== null)).slice(0, 7)
    : []
  const abroad = photon.status === 'fulfilled'
    ? (photon.value.features ?? [])
        .map(f => fromPhoton(f, locale))
        .filter(s => s !== null)
        .filter(s => !spanish.length || !/^(España|Spain|ES)$/i.test(s.country))
    : []
  return dedupe([...spanish, ...abroad]).slice(0, 12)
}

/** Coordinates of a suggestion that came without them (CartoCiudad villages and municipalities). */
export async function resolveCoordinates(ref: string, fetcher: Fetcher): Promise<{ latitude: number, longitude: number } | null> {
  const match = /^cartociudad:([A-Za-z_]+):([\w.-]+)$/.exec(ref)
  if (!match) return null
  const found = await fetcher<CartoCiudadCandidate | null>(`${CARTOCIUDAD}/find`, { id: match[2]!, type: match[1]! }).catch(() => null)
  const latitude = coordinate(found?.lat)
  const longitude = coordinate(found?.lng)
  return latitude !== null && longitude !== null ? { latitude, longitude } : null
}
