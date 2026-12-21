import { describe, expect, it } from 'vitest'
import type { CartoCiudadCandidate, Fetcher, PhotonResponse } from './geocoding'
import { fromCartoCiudad, fromPhoton, resolveCoordinates, searchPlaces } from './geocoding'

const carto = (c: Partial<CartoCiudadCandidate>): CartoCiudadCandidate => ({
  id: '1', type: 'poblacion', address: null, muni: null, province: null, poblacion: null, lat: 0, lng: 0, ...c
})

const village = carto({ id: '700000472', type: 'poblacion', address: 'San Andrés de las Puentes, San Andrés de las Puentes (Torre del Bierzo)', muni: 'Torre del Bierzo', province: 'León', poblacion: 'San Andrés de las Puentes' })
const town = carto({ id: '700002182', type: 'poblacion', address: 'Torre del Bierzo, Torre del Bierzo', muni: 'Torre del Bierzo', province: 'León', poblacion: 'Torre del Bierzo' })
const municipality = carto({ id: '24170', type: 'Municipio', address: 'Torre del Bierzo, León', muni: 'Torre del Bierzo', province: 'León' })
const cemetery = carto({ id: 'BTN_447274', type: 'toponimo', address: 'Cementerio de San Andrés de las Puentes (Torre del Bierzo)', muni: 'Torre del Bierzo', province: 'León', lat: 42.6, lng: -6.36 })
const school = carto({ id: 'SEIG_C_1', type: 'toponimo', address: 'Colegio Público, León', muni: 'León', province: 'León', lat: 42.6, lng: -5.57 })

const rosario: PhotonResponse = {
  features: [
    { geometry: { coordinates: [-60.66, -32.96] }, properties: { osm_type: 'R', osm_id: 3594027, type: 'city', name: 'Rosario', county: 'Gran Rosario', state: 'Santa Fe', country: 'Argentina', countrycode: 'AR' } },
    { geometry: { coordinates: [-6.33, 42.58] }, properties: { osm_type: 'R', osm_id: 342022, type: 'city', name: 'Torre del Bierzo', county: 'El Bierzo', state: 'Castilla y León', country: 'España', countrycode: 'ES' } }
  ]
}

function fakeFetcher(responses: { carto?: unknown, photon?: unknown, find?: unknown }): Fetcher & { calls: string[] } {
  const calls: string[] = []
  const fetcher = (async (url: string) => {
    calls.push(url)
    const value = url.includes('/candidates') ? responses.carto : url.includes('/find') ? responses.find : responses.photon
    if (value instanceof Error) throw value
    return value
  }) as unknown as Fetcher & { calls: string[] }
  fetcher.calls = calls
  return fetcher
}

describe('fromCartoCiudad', () => {
  it('maps a village with its municipality and province, without coordinates yet', () => {
    expect(fromCartoCiudad(village, 'es')).toEqual({
      ref: 'cartociudad:poblacion:700000472',
      source: 'cartociudad',
      kind: 'Población',
      name: 'San Andrés de las Puentes',
      municipality: 'Torre del Bierzo',
      province: 'León',
      country: 'España',
      detail: null,
      latitude: null,
      longitude: null
    })
  })

  it('names landmarks by what they are and keeps their coordinates', () => {
    const s = fromCartoCiudad(cemetery, 'es')!
    expect(s.kind).toBe('Cementerio')
    expect(s.name).toBe('Cementerio de San Andrés de las Puentes')
    expect(s.detail).toBe('Cementerio de San Andrés de las Puentes (Torre del Bierzo)')
    expect([s.latitude, s.longitude]).toEqual([42.6, -6.36])
  })

  it('drops services, landmarks of no genealogical interest and unknown types', () => {
    expect(fromCartoCiudad(school, 'es')).toBeNull()
    expect(fromCartoCiudad(carto({ id: 'BTN_518438', type: 'toponimo', address: 'EDAR Torre del Bierzo, Torre del Bierzo', muni: 'Torre del Bierzo', lat: 42.6, lng: -6.3 }), 'es')).toBeNull()
    expect(fromCartoCiudad(carto({ id: 'BTN_543611', type: 'toponimo', address: 'Ayuntamiento de Torre del Bierzo, Torre del Bierzo', muni: 'Torre del Bierzo', lat: 42.6, lng: -6.3 }), 'es')).toBeNull()
    expect(fromCartoCiudad(carto({ type: 'callejero', address: 'CALLE MAYOR' }), 'es')).toBeNull()
  })
})

describe('fromPhoton', () => {
  it('maps a city abroad with its region and country', () => {
    expect(fromPhoton(rosario.features![0]!, 'es')).toMatchObject({
      ref: 'photon:R3594027',
      kind: 'Localidad',
      name: 'Rosario',
      municipality: null,
      province: 'Santa Fe',
      country: 'Argentina',
      latitude: -32.96,
      longitude: -60.66
    })
  })

  it('words the kind in the request language', () => {
    expect(fromPhoton(rosario.features![0]!, 'en')?.kind).toBe('Town or city')
    expect(fromCartoCiudad(village, 'en')?.kind).toBe('Village or town')
  })
})

describe('searchPlaces', () => {
  it('lists Spanish places from CartoCiudad first, merges village and municipality, then places abroad', async () => {
    const fetcher = fakeFetcher({ carto: [town, municipality, village, cemetery, school], photon: rosario })
    const results = await searchPlaces('Torre del Bierzo', fetcher, 'es')
    expect(results.map(r => `${r.kind}: ${r.name}`)).toEqual([
      'Población: Torre del Bierzo',
      'Población: San Andrés de las Puentes',
      'Cementerio: Cementerio de San Andrés de las Puentes',
      'Localidad: Rosario'
    ])
  })

  it('falls back to Photon for Spain when CartoCiudad is down', async () => {
    const fetcher = fakeFetcher({ carto: new Error('down'), photon: rosario })
    const results = await searchPlaces('Torre', fetcher, 'es')
    expect(results.map(r => r.name)).toEqual(['Rosario', 'Torre del Bierzo'])
  })

  it('fails with a Spanish message when both providers are down', async () => {
    const fetcher = fakeFetcher({ carto: new Error('down'), photon: new Error('down') })
    await expect(searchPlaces('Torre', fetcher, 'es')).rejects.toMatchObject({ statusCode: 502 })
  })
})

describe('resolveCoordinates', () => {
  it('asks CartoCiudad for the coordinates of a village', async () => {
    const fetcher = fakeFetcher({ find: { ...village, lat: 42.5866, lng: -6.337 } })
    expect(await resolveCoordinates('cartociudad:poblacion:700000472', fetcher)).toEqual({ latitude: 42.5866, longitude: -6.337 })
    expect(fetcher.calls[0]).toContain('/find')
  })

  it('returns null for Photon refs and failed lookups', async () => {
    expect(await resolveCoordinates('photon:R3594027', fakeFetcher({}))).toBeNull()
    expect(await resolveCoordinates('cartociudad:poblacion:1', fakeFetcher({ find: new Error('down') }))).toBeNull()
  })
})
