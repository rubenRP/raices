import { repositoryPatchSchema } from '#shared/utils/schemas'
import { updateRepository } from '~~/server/services/sources'

export default defineEventHandler(async (event) => {
  const id = requireIdParam(event)
  const input = await readValidated(event, repositoryPatchSchema)
  return updateRepository(await useDb(), id, input)
})
