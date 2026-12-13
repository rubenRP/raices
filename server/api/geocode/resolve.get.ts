import { z } from 'zod'
import { resolveCoordinates } from '~~/server/services/geocoding'

const querySchema = z.object({ ref: z.string().trim().max(200) })

/** Coordinates of a suggestion that came without them; null when the provider has none. */
export default defineEventHandler(async (event) => {
  const { ref } = await getValidatedQuery(event, query => querySchema.parse(query))
  return resolveCoordinates(ref, geocodeFetcher)
})
