import { sourceInputSchema } from '#shared/utils/schemas'
import { createSource } from '~~/server/services/sources'

export default defineEventHandler(async (event) => {
  const input = await readValidated(event, sourceInputSchema)
  return createSource(await useDb(), input)
})
