import { repositoryInputSchema } from '#shared/utils/schemas'
import { createRepository } from '~~/server/services/sources'

export default defineEventHandler(async (event) => {
  const input = await readValidated(event, repositoryInputSchema)
  return createRepository(await useDb(), input)
})
