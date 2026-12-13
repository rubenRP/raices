import { eventInputSchema } from '#shared/utils/schemas'
import { updateEvent } from '~~/server/services/events'

export default defineEventHandler(async (event) => {
  const id = requireIdParam(event)
  const input = await readValidated(event, eventInputSchema)
  return updateEvent(await useDb(), id, input)
})
