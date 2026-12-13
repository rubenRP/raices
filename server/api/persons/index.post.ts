import { personInputSchema } from '#shared/utils/schemas'
import { createPerson } from '~~/server/services/people'

export default defineEventHandler(async (event) => {
  const input = await readValidated(event, personInputSchema)
  return createPerson(await useDb(), input)
})
