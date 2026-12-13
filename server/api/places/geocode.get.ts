import { z } from 'zod'

const querySchema = z.object({ q: z.string().trim().min(2).max(300) })

interface NominatimResult {
  display_name: string
  lat: string
  lon: string
}

/**
 * Looks up coordinates for a place name with OpenStreetMap Nominatim (results limited to Spain
 * first). Only the place name is sent. Nominatim asks for at most one request per second, which a
 * single user typing a place name stays well under.
 */
export default defineEventHandler(async (event) => {
  const { q } = await getValidatedQuery(event, query => querySchema.parse(query))
  const results = await $fetch<NominatimResult[]>('https://nominatim.openstreetmap.org/search', {
    query: { q, 'format': 'jsonv2', 'limit': 5, 'accept-language': 'es' },
    headers: { 'user-agent': 'raices-genealogy-app/1.0' },
    timeout: 8000
  }).catch(() => {
    throw createError({ statusCode: 502, statusMessage: 'No se pudo consultar el buscador de lugares.' })
  })
  return results.map(r => ({ label: r.display_name, latitude: Number(r.lat), longitude: Number(r.lon) }))
})
