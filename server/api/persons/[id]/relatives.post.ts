import { addRelativeSchema } from '#shared/utils/schemas'
import { addRelative } from '~~/server/services/people'

export default defineEventHandler(async (event) => {
  const id = requireIdParam(event)
  const input = await readValidated(event, addRelativeSchema)
  return addRelative(await useDb(), id, input)
})
