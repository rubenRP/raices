import { placePatchSchema } from '#shared/utils/schemas'
import { updatePlace } from '~~/server/services/places'

export default defineEventHandler(async (event) => {
  const id = requireIdParam(event)
  const input = await readValidated(event, placePatchSchema)
  return updatePlace(await useDb(), id, input)
})
