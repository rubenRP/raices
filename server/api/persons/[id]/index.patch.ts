import { personPatchSchema } from '#shared/utils/schemas'
import { updatePerson } from '~~/server/services/people'

export default defineEventHandler(async (event) => {
  const id = requireIdParam(event)
  const input = await readValidated(event, personPatchSchema)
  return updatePerson(await useDb(), id, input)
})
