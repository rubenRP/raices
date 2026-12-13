import { placeInputSchema } from '#shared/utils/schemas'
import { createPlace } from '~~/server/services/places'

export default defineEventHandler(async (event) => {
  const input = await readValidated(event, placeInputSchema)
  return createPlace(await useDb(), input)
})
