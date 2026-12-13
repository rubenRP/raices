import { personNameInputSchema } from '#shared/utils/schemas'
import { addName } from '~~/server/services/people'

export default defineEventHandler(async (event) => {
  const id = requireIdParam(event)
  const input = await readValidated(event, personNameInputSchema)
  return addName(await useDb(), id, input)
})
