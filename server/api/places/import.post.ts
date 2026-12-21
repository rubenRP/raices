import { placeImportSchema } from '#shared/utils/schemas'
import { resolveCoordinates } from '~~/server/services/geocoding'
import { importPlace } from '~~/server/services/places'

/** Saves a picked suggestion as a place, or returns the matching place already saved. */
export default defineEventHandler(async (event) => {
  const input = await readValidated(event, placeImportSchema)
  return importPlace(await useDb(), input, requestLocale(event), ref => resolveCoordinates(ref, geocodeFetcher))
})
