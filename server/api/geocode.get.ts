import { z } from 'zod'
import { searchPlaces } from '~~/server/services/geocoding'

const querySchema = z.object({ q: z.string().trim().min(2).max(200) })

/** Place suggestions for the place selector (CartoCiudad for Spain, Photon abroad). */
export default defineEventHandler(async (event) => {
  const { q } = await getValidatedQuery(event, query => querySchema.parse(query))
  return searchPlaces(q, geocodeFetcher, requestLocale(event))
})
