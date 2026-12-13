import { sourcePatchSchema } from '#shared/utils/schemas'
import { updateSource } from '~~/server/services/sources'

export default defineEventHandler(async (event) => {
  const id = requireIdParam(event)
  const input = await readValidated(event, sourcePatchSchema)
  return updateSource(await useDb(), id, input)
})
