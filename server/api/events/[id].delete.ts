import { deleteEvent } from '~~/server/services/events'

export default defineEventHandler(async (event) => {
  await deleteEvent(await useDb(), requireIdParam(event))
  return { ok: true }
})
