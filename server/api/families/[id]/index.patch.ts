import { familyPatchSchema } from '#shared/utils/schemas'
import { updateFamily } from '~~/server/services/people'

export default defineEventHandler(async (event) => {
  const id = requireIdParam(event)
  const input = await readValidated(event, familyPatchSchema)
  return updateFamily(await useDb(), id, input)
})
