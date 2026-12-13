import { deletePlace } from '~~/server/services/places'

export default defineEventHandler(async (event) => {
  await deletePlace(await useDb(), requireIdParam(event))
  return { ok: true }
})
