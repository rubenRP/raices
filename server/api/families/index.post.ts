import { familyInputSchema } from '#shared/utils/schemas'
import { createFamily } from '~~/server/services/people'

export default defineEventHandler(async (event) => {
  const input = await readValidated(event, familyInputSchema)
  return createFamily(await useDb(), input)
})
