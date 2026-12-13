import { personNamePatchSchema } from '#shared/utils/schemas'
import { updateName } from '~~/server/services/people'

export default defineEventHandler(async (event) => {
  const id = requireIdParam(event)
  const input = await readValidated(event, personNamePatchSchema)
  return updateName(await useDb(), id, input)
})
