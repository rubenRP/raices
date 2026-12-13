import { eventInputSchema } from '#shared/utils/schemas'
import { createEvent } from '~~/server/services/events'

export default defineEventHandler(async (event) => {
  const input = await readValidated(event, eventInputSchema)
  return createEvent(await useDb(), input)
})
